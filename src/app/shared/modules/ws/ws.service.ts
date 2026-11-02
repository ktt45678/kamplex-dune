import { Inject, Injectable, Optional } from '@angular/core';
import { Packr } from 'msgpackr';
import { defer, filter, map, share, startWith, Subject, take } from 'rxjs';

import { WsPacketType } from '../../../core/enums';
import { AuthService } from '../../../core/services/auth.service';
import { environment } from '../../../../environments/environment';
import { WS_AUTH, WS_NAMESPACE } from './ws.token';

interface WsEvent {
  name: string;
  data?: unknown;
}

const ACK_TIMEOUT = 10000;
const PING_INTERVAL = 25000;
const PONG_TIMEOUT = 10000;
const MAX_RECONNECT_DELAY = 30000;
const packr = new Packr({ useRecords: false });

@Injectable()
export class WsService {
  public sid?: string;
  private url: string;
  private events$!: Subject<WsEvent>;
  private ws?: WebSocket;
  private stopped = true;
  private reconnectAttempts = 0;
  private reconnectTimer?: number;
  private pingTimer?: number;
  private pongTimer?: number;
  private ackId = 0;
  private acks = new Map<number, (data: unknown) => void>();
  private ackHandlers = new Map<string, (data: any) => unknown>();

  constructor(private authService: AuthService, @Inject(WS_NAMESPACE) @Optional() private wsNamespace?: string,
    @Inject(WS_AUTH) @Optional() private wsAuth?: boolean) {
    const url = this.wsNamespace ? `${environment.socketUrl}/${this.wsNamespace}` : environment.socketUrl;
    this.url = url.replace(/^http/, 'ws');
  }

  init(): void {
    this.events$ = new Subject<WsEvent>();
    this.stopped = false;
    this.connect();
  }

  fromEvent<T>(eventName: string) {
    const event$ = this.events$.pipe(filter(event => event.name === eventName), map(event => event.data as T));
    if (eventName !== 'connect') return event$.pipe(share());
    // Wait for connect event after connected to run setup
    return defer(() => this.sid ? event$.pipe(startWith(undefined as T)) : event$).pipe(share());
  }

  fromEventOnce<T>(eventName: string) {
    return this.fromEvent<T>(eventName).pipe(take(1));
  }

  joinRoom(room: string) {
    this.emit('room:join', room);
  }

  leaveRoom(room: string) {
    this.emit('room:leave', room);
  }

  emit(event: string, data?: unknown): void {
    this.send([WsPacketType.EVENT, event, data ?? null]);
  }

  emitWithAck<T = unknown>(event: string, data?: unknown, timeout = ACK_TIMEOUT): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const ackId = ++this.ackId;
      const timer = window.setTimeout(() => {
        this.acks.delete(ackId);
        reject(new Error(`Ack timeout for ${event}`));
      }, timeout);
      this.acks.set(ackId, response => {
        this.acks.delete(ackId);
        window.clearTimeout(timer);
        resolve(response as T);
      });
      this.send([WsPacketType.EVENT, event, data ?? null, ackId]);
    });
  }

  onEventWithAck<T, R = unknown>(eventName: string, handler: (data: T) => R | Promise<R>): () => void {
    this.ackHandlers.set(eventName, handler);
    return () => this.ackHandlers.get(eventName) === handler && this.ackHandlers.delete(eventName);
  }

  destroy(): void {
    this.stopped = true;
    window.clearTimeout(this.reconnectTimer);
    this.send([WsPacketType.DISCONNECT]);
    this.closeSocket(1000);
    this.events$.complete();
  }

  private connect(): void {
    const protocols = ['kamplex.msgpack'];
    const token = this.authService.accessTokenValue;
    this.wsAuth && token && protocols.push(`kamplex.auth.${token}`);
    const ws = new WebSocket(this.url, protocols);
    ws.binaryType = 'arraybuffer';
    ws.onmessage = event => this.handlePacket(packr.unpack(new Uint8Array(event.data)));
    ws.onclose = () => this.dropSocket();
    this.ws = ws;
  }

  private handlePacket(packet: unknown[]): void {
    switch (packet[0]) {
      case WsPacketType.CONNECT:
        this.sid = (packet[1] as { sid: string }).sid;
        this.reconnectAttempts = 0;
        this.startHeartbeat();
        this.events$.next({ name: 'connect' });
        break;
      case WsPacketType.EVENT:
        if (typeof packet[3] === 'number') {
          this.replyAck(packet[1] as string, packet[2], packet[3]);
        }
        this.events$.next({ name: packet[1] as string, data: packet[2] });
        break;
      case WsPacketType.ACK:
        this.acks.get(packet[1] as number)?.(packet[2]);
        break;
      case WsPacketType.PONG:
        window.clearTimeout(this.pongTimer);
        break;
    }
  }

  private replyAck(eventName: string, data: unknown, ackId: number): void {
    const handler = this.ackHandlers.get(eventName);
    Promise.resolve().then(() => handler?.(data)).then(
      response => this.send([WsPacketType.ACK, ackId, response ?? null]),
      () => this.send([WsPacketType.ACK, ackId, null])
    );
  }

  private startHeartbeat(): void {
    this.pingTimer = window.setInterval(() => {
      this.send([WsPacketType.PING]);
      this.pongTimer = window.setTimeout(() => this.dropSocket(), PONG_TIMEOUT);
    }, PING_INTERVAL);
  }

  private dropSocket(): void {
    this.closeSocket();
    this.scheduleReconnect();
  }

  private scheduleReconnect(): void {
    if (this.stopped) return;
    const delay = Math.min(MAX_RECONNECT_DELAY, 1000 * 2 ** this.reconnectAttempts);
    this.reconnectAttempts++;
    this.reconnectTimer = window.setTimeout(() => this.connect(), delay / 2 + Math.random() * delay / 2);
  }

  private closeSocket(code?: number): void {
    const ws = this.ws;
    if (!ws) return;
    ws.onmessage = null;
    ws.onclose = null;
    ws.close(code);
    this.ws = undefined;
    this.sid = undefined;
    window.clearInterval(this.pingTimer);
    window.clearTimeout(this.pongTimer);
  }

  private send(packet: unknown[]): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(packr.pack(packet));
    }
  }
}
