import { HttpClient, HttpContext, HttpEventType, HttpStatusCode } from '@angular/common/http';
import { Injectable, signal } from '@angular/core';
import { BehaviorSubject, concatMap, Observable, retry, switchMap, tap } from 'rxjs';

import { QueueUploadStatus } from '../enums';
import { UploadSession } from '../models';
import { FileUpload } from '../utils';
import { QUEUE_UPLOAD_CHUNK_SIZE, QUEUE_UPLOAD_RETRIES, QUEUE_UPLOAD_RETRY_DELAY } from '../../../environments/config';
import { CAN_INTERCEPT } from '../tokens';

@Injectable()
export class QueueUploadService {
  private readonly activeStatuses = [QueueUploadStatus.PENDING, QueueUploadStatus.UPLOADING];
  public readonly activeUploadIds = signal<ReadonlySet<string>>(new Set());
  private _files: FileUpload[] = [];
  private _uploadedBytes = 0;
  private _totalBytes = 0;
  private _timeStarted = 0;
  private _uploadQueue: BehaviorSubject<FileUpload[]>;
  public uploadQueue: Observable<FileUpload[]>;
  private _displayQueue: BehaviorSubject<boolean>;
  public displayQueue: Observable<boolean>;
  private _timeRemaining: BehaviorSubject<number>;
  public timeRemaining: Observable<number>;

  constructor(private http: HttpClient) {
    this._uploadQueue = new BehaviorSubject<FileUpload[]>([]);
    this.uploadQueue = this._uploadQueue.asObservable();
    this._displayQueue = new BehaviorSubject<boolean>(false);
    this.displayQueue = this._displayQueue.asObservable();
    this._timeRemaining = new BehaviorSubject<number>(0);
    this.timeRemaining = this._timeRemaining.asObservable();
  }

  public addToQueue(id: string, file: File, createUrl: string, completeUrl: string): void {
    const queuedUploadFile = new FileUpload(id, file, createUrl, completeUrl);
    const totalFiles = this._files.push(queuedUploadFile);
    this.notifyQueueChanged();
    if (this._files.filter(u => u.status === QueueUploadStatus.UPLOADING).length === 0) {
      this._timeStarted = Date.now();
    }
    this.upload(this._files[totalFiles - 1]);
    this.showQueue();
  }

  public removeFromQueue(queuedUploadFile: FileUpload) {
    for (let i = 0; i < this._files.length; i++) {
      if (this._files[i].id === queuedUploadFile.id) {
        this._files.splice(i, 1);
        this.notifyQueueChanged();
        break;
      }
    }
  }

  public showQueue(): void {
    this._displayQueue.next(true);
  }

  public hideQueue(): void {
    this._displayQueue.next(false);
  }

  public isMediaInQueue(id: string): boolean {
    return this._files.some(f => f.id === id && this.activeStatuses.includes(f.status));
  }

  private notifyQueueChanged(): void {
    this._uploadQueue.next(this._files);
    this.activeUploadIds.set(new Set(this._files.filter(f => this.activeStatuses.includes(f.status)).map(f => f.id)));
  }

  private upload(queuedUploadFile: FileUpload) {
    queuedUploadFile.updateProgress(0);
    this._totalBytes += queuedUploadFile.file.size;

    const subscription = this.http.post<UploadSession>(queuedUploadFile.createUrl, {
      filename: queuedUploadFile.file.name,
      mimeType: queuedUploadFile.file.type,
      size: queuedUploadFile.file.size
    }).pipe(switchMap((session: UploadSession) => {
      return new Observable<{ sessionId: string, fileId: string }>(observer2 => {
        let allChunkUploadedBytes = 0;
        let lastUploadedBytes = 0;
        const chunkUploadSub = new Observable<{ startOffset: number, endOffset: number, fileSize: number, chunk: Blob }>(observer => {
          const chunkSize = session.partSize || QUEUE_UPLOAD_CHUNK_SIZE;
          if (session.partUrls && session.partUrls.length !== Math.ceil(queuedUploadFile.file.size / chunkSize)) {
            observer.error(new Error('The part url count does not match the chunk count'));
            return;
          }
          for (let startOffset = 0; startOffset < queuedUploadFile.file.size; startOffset += chunkSize) {
            const endOffset = Math.min(startOffset + chunkSize, queuedUploadFile.file.size);
            const chunk = queuedUploadFile.file.slice(startOffset, endOffset);
            observer.next({ startOffset, endOffset: endOffset - 1, chunk, fileSize: queuedUploadFile.file.size });
          }
          observer.complete();
        }).pipe(concatMap(({ startOffset, endOffset, fileSize, chunk }, chunkIndex) => {
          const searchParams = new URL(session.url).searchParams;
          const protocol = searchParams.get('protocol');
          const isTus = protocol === 'tus';
          const isS3 = protocol === 's3';
          // A presigned part url takes the bytes alone, the part number is in the url
          const headers: Record<string, string> = isS3 ? {} : isTus ? {
            'Tus-Resumable': '1.0.0',
            'Upload-Offset': `${startOffset}`,
            'Content-Type': 'application/offset+octet-stream',
            'ngsw-bypass': 'true'
          } : {
            'Content-Range': `bytes ${startOffset}-${endOffset}/${fileSize}`,
            'ngsw-bypass': 'true'
          };
          const method = isTus ? 'PATCH' : 'PUT';
          const chunkUrl = isS3 ? session.partUrls![chunkIndex] : session.url;
          return this.http.request<{ id: string }>(method, chunkUrl, {
            body: chunk,
            headers,
            context: new HttpContext().set(CAN_INTERCEPT, []),
            reportUploadProgress: true,
            responseType: 'json',
            observe: 'events'
          }).pipe(
            retry({ count: QUEUE_UPLOAD_RETRIES, delay: QUEUE_UPLOAD_RETRY_DELAY }),
            tap(res => {
              if (res.type === HttpEventType.UploadProgress) {
                // Chunk upload progress
                const fileUploadedBytes = allChunkUploadedBytes + res.loaded;
                const percent = (fileUploadedBytes / queuedUploadFile.file.size) * 100;
                queuedUploadFile.updateProgress(percent);
                this.notifyQueueChanged();
                // Total uploaded bytes in queue
                this._uploadedBytes += allChunkUploadedBytes - lastUploadedBytes;
                lastUploadedBytes = allChunkUploadedBytes;
                // Estimate upload speed
                const timeElapsed = Date.now() - this._timeStarted;
                const uploadSpeed = this._uploadedBytes / timeElapsed;
                // Make sure not to divide by zero
                if (uploadSpeed > 0)
                  this._timeRemaining.next((this._totalBytes - this._uploadedBytes) / uploadSpeed);
              } else if (res.type === HttpEventType.Response) {
                // Chunk success
                allChunkUploadedBytes += chunk.size;
                const allUploaded = allChunkUploadedBytes >= queuedUploadFile.file.size;
                const isCompleted = isS3
                  ? res.status === HttpStatusCode.Ok && allUploaded
                  : isTus
                    ? res.status === HttpStatusCode.NoContent && allUploaded
                    : res.status === HttpStatusCode.Created && res.body;
                if (isCompleted) {
                  const fileId = isTus || isS3
                    ? searchParams.get('filePath') ?? ''
                    : res.body?.id ?? '';
                  queuedUploadFile.updateProgress(100);
                  queuedUploadFile.completed();
                  this.notifyQueueChanged();
                  observer2.next({ sessionId: session._id, fileId });
                  observer2.complete();
                }
              }
            }));
        })).subscribe({ error: error => observer2.error(error) });
        return () => {
          if (queuedUploadFile.status !== QueueUploadStatus.UPLOADING) return;
          chunkUploadSub.unsubscribe();
          queuedUploadFile.cancel();
          this.notifyQueueChanged();
          observer2.complete();
        }
      });
    }), switchMap(data => {
      const completeUrl = queuedUploadFile.completeUrl.replace(':id', data.sessionId);
      return this.http.post(completeUrl, {
        fileId: data.fileId
      });
    })).subscribe({
      error: () => {
        queuedUploadFile.failed();
        this.notifyQueueChanged();
      }
    });

    queuedUploadFile.subscription = subscription;
  }
}
