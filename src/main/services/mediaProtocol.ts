import { net, protocol } from 'electron';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const APP_MEDIA_SCHEME = 'app-media';

export class MediaProtocolService {
  private readonly assetMap = new Map<string, string>();

  registerAsset(assetId: string, absoluteFilePath: string): string {
    this.assetMap.set(assetId, absoluteFilePath);
    return `${APP_MEDIA_SCHEME}://asset/${encodeURIComponent(assetId)}`;
  }

  resolveAssetPath(assetId: string): string | undefined {
    return this.assetMap.get(assetId);
  }

  unregisterAsset(assetId: string): void {
    this.assetMap.delete(assetId);
  }

  clearDynamicAssets(keepIds: Set<string>): void {
    for (const id of this.assetMap.keys()) {
      if (!keepIds.has(id)) {
        this.assetMap.delete(id);
      }
    }
  }

  installProtocolHandler(): void {
    protocol.handle(APP_MEDIA_SCHEME, async (request) => {
      try {
        const parsed = new URL(request.url);
        if (parsed.hostname !== 'asset') {
          return new Response('Forbidden', { status: 403 });
        }
        const rawId = parsed.pathname.replace(/^\/+/, '');
        const assetId = decodeURIComponent(rawId);
        const filePath = this.assetMap.get(assetId);
        if (!filePath || !existsSync(filePath)) {
          return new Response('Not Found', { status: 404 });
        }

        const headers = new Headers();
        const rangeHeader = request.headers.get('range');
        if (rangeHeader) {
          headers.set('range', rangeHeader);
        }

        return net.fetch(pathToFileURL(filePath).toString(), {
          method: request.method,
          headers
        });
      } catch {
        return new Response('Bad Request', { status: 400 });
      }
    });
  }
}
