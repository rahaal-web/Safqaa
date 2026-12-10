import {
  AuthMethodId,
  AuthSettingsConfig,
  RegistrationStepConfig,
  RegistrationStepId,
} from '../types/store';

export const REGISTRATION_STEP_ORDER_DEFAULT: RegistrationStepId[] = [
  'gps',
  'country',
  'region',
  'location',
];

export const DEFAULT_AUTH_SETTINGS: AuthSettingsConfig = {
  allowLogin: true,
  allowRegistration: true,
  allowGuestBrowsing: true,
  defaultMode: 'login',
  loginMethods: {
    phone: true,
    email: true,
    google: true,
  },
  registerMethods: {
    phone: true,
    email: true,
    google: true,
  },
  registrationSteps: [
    { id: 'gps', enabled: true, sortOrder: 1 },
    { id: 'country', enabled: true, sortOrder: 2 },
    { id: 'region', enabled: true, sortOrder: 3 },
    { id: 'location', enabled: true, sortOrder: 4 },
  ],
};

function sanitizeMethodMap(
  raw?: Partial<Record<AuthMethodId, unknown>> | null
): Record<AuthMethodId, boolean> {
  return {
    phone: typeof raw?.phone === 'boolean' ? raw.phone : true,
    email: typeof raw?.email === 'boolean' ? raw.email : true,
    google: typeof raw?.google === 'boolean' ? raw.google : true,
  };
}

export function normalizeAuthSettings(
  raw?: Partial<AuthSettingsConfig> | null
): AuthSettingsConfig {
  const allowLogin = typeof raw?.allowLogin === 'boolean' ? raw.allowLogin : true;
  const allowRegistration =
    typeof raw?.allowRegistration === 'boolean' ? raw.allowRegistration : true;
  const allowGuestBrowsing =
    typeof raw?.allowGuestBrowsing === 'boolean' ? raw.allowGuestBrowsing : true;

  let defaultMode: 'login' | 'register' =
    raw?.defaultMode === 'register' ? 'register' : 'login';
  if (!allowLogin && allowRegistration) {
    defaultMode = 'register';
  } else if (!allowRegistration && allowLogin) {
    defaultMode = 'login';
  }

  const rawSteps = Array.isArray(raw?.registrationSteps) ? raw.registrationSteps : [];
  const stepMap = new Map<RegistrationStepId, RegistrationStepConfig>();

  for (const item of rawSteps) {
    if (!item || typeof item !== 'object') continue;
    const id = item.id as RegistrationStepId;
    if (!REGISTRATION_STEP_ORDER_DEFAULT.includes(id)) continue;
    if (stepMap.has(id)) continue;
    const sortOrder = Number.isFinite(Number(item.sortOrder))
      ? Math.max(1, Math.floor(Number(item.sortOrder)))
      : REGISTRATION_STEP_ORDER_DEFAULT.indexOf(id) + 1;
    stepMap.set(id, {
      id,
      enabled: typeof item.enabled === 'boolean' ? item.enabled : true,
      sortOrder,
    });
  }

  REGISTRATION_STEP_ORDER_DEFAULT.forEach((id, idx) => {
    if (!stepMap.has(id)) {
      stepMap.set(id, {
        id,
        enabled: true,
        sortOrder: 100 + idx,
      });
    }
  });

  const registrationSteps: RegistrationStepConfig[] = Array.from(stepMap.values())
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((step, idx) => ({
      id: step.id,
      enabled: step.enabled,
      sortOrder: idx + 1,
    }));

  return {
    allowLogin,
    allowRegistration,
    allowGuestBrowsing,
    defaultMode,
    loginMethods: sanitizeMethodMap(raw?.loginMethods),
    registerMethods: sanitizeMethodMap(raw?.registerMethods),
    registrationSteps,
  };
}

export function getEnabledRegistrationSteps(
  settings: AuthSettingsConfig,
  opts?: { hasPlaces?: boolean }
): RegistrationStepId[] {
  const hasPlaces = opts?.hasPlaces ?? true;
  return settings.registrationSteps
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .filter((s) => s.enabled && (s.id !== 'region' || hasPlaces))
    .map((s) => s.id);
}

export function getNextRegistrationStep(
  current: RegistrationStepId,
  orderedEnabledSteps: RegistrationStepId[]
): RegistrationStepId | null {
  const idx = orderedEnabledSteps.indexOf(current);
  if (idx === -1) return orderedEnabledSteps[0] || null;
  return orderedEnabledSteps[idx + 1] || null;
}

export function getPrevRegistrationStep(
  current: RegistrationStepId,
  orderedEnabledSteps: RegistrationStepId[]
): RegistrationStepId | null {
  const idx = orderedEnabledSteps.indexOf(current);
  if (idx <= 0) return null;
  return orderedEnabledSteps[idx - 1] || null;
}

export function getEffectiveAuthMode(
  settings: AuthSettingsConfig,
  preferred?: 'login' | 'register'
): 'login' | 'register' {
  if (preferred === 'login' && settings.allowLogin) return 'login';
  if (preferred === 'register' && settings.allowRegistration) return 'register';
  if (settings.defaultMode === 'register' && settings.allowRegistration) return 'register';
  if (settings.allowLogin) return 'login';
  if (settings.allowRegistration) return 'register';
  return 'login';
}
