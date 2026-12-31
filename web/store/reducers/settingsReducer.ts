import { SettingsState, SettingsAction } from '../actions/settingsActions';
import {
  SETTINGS_INITIALIZE,
  SETTINGS_SET_VARIANT,
  SETTINGS_SET_LOCALE,
  SETTINGS_SET_THEME_MODE,
  SETTINGS_SET_SOUND_ENABLED,
  SETTINGS_SET_SOUND_VOLUME,
  SETTINGS_SET_NOTIFICATIONS_ENABLED,
  SETTINGS_SET_LARGER_UI_TEXT,
  SETTINGS_SET_SHOW_TUTOR,
  SETTINGS_SET_BEGINNER_ASSIST,
  SETTINGS_SET_DISPLAY_MODE,
  SETTINGS_SET_GAME_SPEED,
  SETTINGS_SET_LIVE_FAAN_METER,
  SETTINGS_SET_TILE_VOICE,
  SETTINGS_SET_TILE_VOICE_ENABLED,
  SETTINGS_SET_TILE_VOICE_VOLUME,
  SETTINGS_SET_TILE_PALETTE,
  SETTINGS_SET_TABLE_FELT,
  SETTINGS_SET_NPC_ROSTER,
  SETTINGS_SET_NPC_ROSTER_MODE,
  SETTINGS_SET_CRT_EFFECT,
  SETTINGS_SET_MUSIC_ENABLED,
  SETTINGS_SET_MUSIC_VOLUME,
} from '../actions/settingsActions';
import { DEFAULT_TILE_PALETTE, DEFAULT_TABLE_FELT, DEFAULT_ROSTER } from '@/lib/cosmetics';
import { AppConstants } from '@/constants/appConstants';

const initialState: SettingsState = {
  selectedVariant: 'Hong Kong Mahjong',
  locale: 'en',
  themeMode: 'retro',
  soundEnabled: true,
  soundVolume: AppConstants.DEFAULT_SOUND_VOLUME,
  notificationsEnabled: true,
  largerUiText: false,
  showTutor: true,
  beginnerAssist: 'auto',
  displayMode: 'tutor',
  gameSpeed: 'normal',
  liveFaanMeter: true,
  tileVoice: 'english',
  tileVoiceEnabled: false,
  tileVoiceVolume: AppConstants.DEFAULT_TILE_VOICE_VOLUME,
  tilePalette: DEFAULT_TILE_PALETTE,
  tableFelt: DEFAULT_TABLE_FELT,
  npcRoster: DEFAULT_ROSTER,
  npcRosterMode: 'auto',
  crtEffect: false,
  musicEnabled: true,
  musicVolume: AppConstants.DEFAULT_MUSIC_VOLUME,
};

export const settingsReducer = (
  state: SettingsState = initialState,
  action: SettingsAction
): SettingsState => {
  switch (action.type) {
    case SETTINGS_INITIALIZE:
      return { ...action.payload };
    case SETTINGS_SET_VARIANT:
      return { ...state, selectedVariant: action.payload };
    case SETTINGS_SET_LOCALE:
      return { ...state, locale: action.payload };
    case SETTINGS_SET_THEME_MODE:
      return { ...state, themeMode: action.payload };
    case SETTINGS_SET_SOUND_ENABLED:
      return { ...state, soundEnabled: action.payload };
    case SETTINGS_SET_SOUND_VOLUME:
      return { ...state, soundVolume: action.payload };
    case SETTINGS_SET_NOTIFICATIONS_ENABLED:
      return { ...state, notificationsEnabled: action.payload };
    case SETTINGS_SET_LARGER_UI_TEXT:
      return { ...state, largerUiText: action.payload };
    case SETTINGS_SET_SHOW_TUTOR:
      return { ...state, showTutor: action.payload };
    case SETTINGS_SET_BEGINNER_ASSIST:
      return { ...state, beginnerAssist: action.payload };
    case SETTINGS_SET_DISPLAY_MODE:
      return { ...state, displayMode: action.payload };
    case SETTINGS_SET_GAME_SPEED:
      return { ...state, gameSpeed: action.payload };
    case SETTINGS_SET_LIVE_FAAN_METER:
      return { ...state, liveFaanMeter: action.payload };
    case SETTINGS_SET_TILE_VOICE_ENABLED:
      return { ...state, tileVoiceEnabled: action.payload };
    case SETTINGS_SET_TILE_VOICE_VOLUME:
      return { ...state, tileVoiceVolume: action.payload };
    case SETTINGS_SET_TILE_VOICE:
      return { ...state, tileVoice: action.payload };
    case SETTINGS_SET_TILE_PALETTE:
      return { ...state, tilePalette: action.payload };
    case SETTINGS_SET_TABLE_FELT:
      return { ...state, tableFelt: action.payload };
    case SETTINGS_SET_NPC_ROSTER:
      return { ...state, npcRoster: action.payload };
    case SETTINGS_SET_NPC_ROSTER_MODE:
      return { ...state, npcRosterMode: action.payload };
    case SETTINGS_SET_CRT_EFFECT:
      return { ...state, crtEffect: action.payload };
    case SETTINGS_SET_MUSIC_ENABLED:
      return { ...state, musicEnabled: action.payload };
    case SETTINGS_SET_MUSIC_VOLUME:
      return { ...state, musicVolume: action.payload };
    default:
      return state;
  }
};