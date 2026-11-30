import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { UserConnectionProvider, UserConnectionPublic } from '../../../../core/models';
import { AniListIconComponent, DiscordIconComponent, MyAnimeListIconComponent, SimklIconComponent } from '../../../../shared/components/brand-icons';
import { PROVIDER_NAMES } from '../../pages/settings/connections-settings/provider-names.constants';

@Component({
  standalone: true,
  selector: 'app-profile-connections',
  imports: [TranslocoDirective, AniListIconComponent, DiscordIconComponent, MyAnimeListIconComponent,
    SimklIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-wrap gap-1.5' },
  templateUrl: './profile-connections.component.html',
  styleUrl: './profile-connections.component.scss'
})
export class ProfileConnectionsComponent {
  readonly names = PROVIDER_NAMES;
  readonly colors: Record<UserConnectionProvider, string> = {
    anilist: '#3db4f2',
    myanimelist: '#2e51a2',
    simkl: '#ffffff',
    discord: '#5865f2'
  };

  readonly connections = input.required<UserConnectionPublic[]>();
  readonly links = computed(() => this.connections().map(connection => ({
    ...connection,
    url: this.profileUrl(connection)
  })));

  private profileUrl(connection: UserConnectionPublic): string {
    // Simkl and Discord profiles use account id, username for others
    const name = encodeURIComponent(connection.username);
    const id = encodeURIComponent(connection.providerUserId);
    switch (connection.provider) {
      case 'anilist': return `https://anilist.co/user/${name}/`;
      case 'myanimelist': return `https://myanimelist.net/profile/${name}`;
      case 'simkl': return `https://simkl.com/${id}/`;
      case 'discord': return `https://discord.com/users/${id}`;
    }
  }
}
