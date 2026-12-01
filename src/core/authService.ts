import * as vscode from 'vscode';
import type { GitPlatform } from '../../shared/protocol.js';

export class AuthService {
  constructor(private readonly secrets: vscode.SecretStorage) {}

  private keyFor(platform: GitPlatform, host: string): string {
    return `gitex.token.${platform}.${host.toLowerCase()}`;
  }

  public async getToken(platform: GitPlatform, host: string): Promise<string | undefined> {
    return this.secrets.get(this.keyFor(platform, host));
  }

  public async promptAndStoreToken(
    platform: GitPlatform,
    host: string,
  ): Promise<string | undefined> {
    const label = platform === 'gitlab' ? 'GitLab Personal Access Token' : 'Bitbucket Access Token';
    const placeholder =
      platform === 'gitlab'
        ? 'glpat-xxxxxxxxxxxxxxxxxxxx (read_api scope)'
        : 'Bearer token or username:app_password';

    const value = await vscode.window.showInputBox({
      title: `Connect ${platform.toUpperCase()} (${host})`,
      prompt: `Enter your ${label} for ${host}. Stored securely in VS Code SecretStorage.`,
      placeHolder: placeholder,
      password: true,
      ignoreFocusOut: true,
    });

    const trimmed = value?.trim();
    if (!trimmed) return undefined;

    await this.secrets.store(this.keyFor(platform, host), trimmed);
    return trimmed;
  }

  public async clearToken(platform: GitPlatform, host: string): Promise<void> {
    await this.secrets.delete(this.keyFor(platform, host));
  }
}
