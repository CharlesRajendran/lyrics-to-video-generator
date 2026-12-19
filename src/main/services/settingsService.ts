import Store from 'electron-store';
import { AppSettingsSchema, type AppSettings } from '../../shared/types/models';

const DEFAULT_SETTINGS: AppSettings = {
  schemaVersion: 1,
  locale: 'en',
  defaultPresetId: 'youtube-1080p',
  defaultMoodId: 'calm-asmr'
};

export class SettingsService {
  private readonly store: Store<AppSettings>;

  constructor() {
    this.store = new Store<AppSettings>({
      name: 'settings',
      defaults: DEFAULT_SETTINGS
    });
  }

  load(): AppSettings {
    const parsed = AppSettingsSchema.safeParse(this.store.store);
    if (parsed.success) {
      return parsed.data;
    }
    return { ...DEFAULT_SETTINGS };
  }

  save(next: AppSettings): AppSettings {
    const validated = AppSettingsSchema.parse(next);
    this.store.set(validated);
    return validated;
  }
}
