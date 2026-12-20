export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  avatarUrl?: string | null;
  emailVerified?: boolean;
  createdAt?: string;
  totalOrders?: number;
  hasPasswordProvider?: boolean;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface AuthActionResult {
  success: boolean;
  user?: User;
  error?: string;
  code?: string;
}

export interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;

  login: (email: string, password: string) => Promise<boolean>;
  loginWithEmail: (email: string, password: string) => Promise<AuthActionResult>;
  loginWithGoogle: () => Promise<AuthActionResult>;
  register: (
    name: string,
    email: string,
    phone: string,
    password: string
  ) => Promise<boolean>;

  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  resendVerificationEmail: () => Promise<{ success: boolean; message: string }>;
  reloadVerification: () => Promise<boolean>;
  updateUserProfile: (name: string, phone: string) => Promise<void>;
  changeUserPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  linkEmailPassword: (newPassword: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  confirmResetPassword: (oobCode: string, newPassword: string) => Promise<void>;
}