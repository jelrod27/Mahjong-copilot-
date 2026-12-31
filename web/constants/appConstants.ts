export class AppConstants {

  // Mahjong Variants
  static readonly VARIANTS = [
    'Hong Kong Mahjong',
    'Japanese Riichi Mahjong',
    'Chinese Classical Mahjong',
    'American Mahjong',
    'Singaporean Mahjong',
  ];

  // Storage Keys
  static readonly SELECTED_VARIANT_KEY = 'selected_variant';
  static readonly THEME_MODE_KEY = 'theme_mode';
  static readonly LANGUAGE_KEY = 'language';
  static readonly SOUND_ENABLED_KEY = 'sound_enabled';
  static readonly SOUND_VOLUME_KEY = 'sound_volume';
  /** Preserve the original 0.3 effects gain. */
  static readonly DEFAULT_SOUND_VOLUME = 60;
  static readonly LARGER_UI_TEXT_KEY = 'larger_ui_text';
  static readonly SHOW_TUTOR_KEY = 'show_tutor';
  /** Stored as 'auto' | 'on' | 'off'. See lib/beginnerAssist.ts. */
  static readonly BEGINNER_ASSIST_KEY = 'beginner_assist';
  /** In-game overlay mode: tutor, shantenHeat, or off. */
  static readonly DISPLAY_MODE_KEY = 'display_mode';
  /** Pacing of AI turns during play: relaxed, normal, or fast. */
  static readonly GAME_SPEED_KEY = 'game_speed';
  static readonly LIVE_FAAN_METER_KEY = 'live_faan_meter';
  static readonly TILE_VOICE_KEY = 'tile_voice';
  static readonly TILE_VOICE_ENABLED_KEY = 'tile_voice_enabled';
  static readonly TILE_VOICE_VOLUME_KEY = 'tile_voice_volume';
  static readonly DEFAULT_TILE_VOICE_VOLUME = 90;
  static readonly TILE_PALETTE_KEY = 'tile_palette';
  static readonly TABLE_FELT_KEY = 'table_felt';
  static readonly NPC_ROSTER_KEY = 'npc_roster';
  /** `auto` alternates rosters each match; `fixed` uses NPC_ROSTER_KEY. */
  static readonly NPC_ROSTER_MODE_KEY = 'npc_roster_mode';
  /** Monotonic counter driving auto roster rotation. */
  static readonly MATCH_ROSTER_COUNTER_KEY = 'match_roster_counter';
  /** CRT scanline overlay on the game table. */
  static readonly CRT_EFFECT_KEY = 'crt_effect';
  /** Chiptune background music during play. */
  static readonly MUSIC_ENABLED_KEY = 'music_enabled';
  /** Stored 0-100 so it round-trips through setInt. */
  static readonly MUSIC_VOLUME_KEY = 'music_volume';
  /** Shared by fresh installs and reset to defaults. */
  static readonly DEFAULT_MUSIC_VOLUME = 70;
}
