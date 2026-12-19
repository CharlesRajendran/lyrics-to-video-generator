import type { CreatorApi } from '../shared/types/ipc';

declare global {
  interface Window {
    readonly creatorApi: CreatorApi;
  }
}

export {};
