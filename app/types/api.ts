export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  branchAccessType?: "ALL" | "SELECTED";
  branchId?: string;
  branchIds?: string[];
  branches?: Array<{
    id: string;
    name: string;
    code: string;
    gstin?: string;
    stateCode?: string;
    isActive?: boolean;
  }>;
  branch?: {
    id: string;
    name: string;
    code: string;
    gstin?: string;
    stateCode?: string;
    isActive?: boolean;
  };
  roles?: Array<{
    id: string;
    name: string;
    code: string;
  }>;
  permissions?: UserPermission[];
  status?: "ACTIVE" | "SUSPENDED";
  isActive?: boolean;
  lastLoginAt?: string;
  role?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthUser {
  branch?: { id: string; name: string } | null;
  id: string;
  name: string;
  email: string;
  phone?: string;
  status?: "ACTIVE" | "SUSPENDED";
  branchAccessType?: "ALL" | "SELECTED";
  branchId?: string | null;
  branchIds?: string[];
  branches?: Array<{ id: string; name: string; code: string }>;
  isActive?: boolean;
  lastLoginAt?: string;
  createdAt?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface SignupPayload {
  name: string;
  email: string;
  password: string;
  phone?: string;
}

export interface CreateUserPayload {
  name: string;
  email: string;
  password?: string;
  phone?: string;
  branchAccessType?: "ALL" | "SELECTED";
  branchId?: string;
  branchIds?: string[];
}

export interface UpdateUserPayload {
  name?: string;
  email?: string;
  phone?: string;
  branchAccessType?: "ALL" | "SELECTED";
  branchId?: string;
  branchIds?: string[];
}

export interface UpdateUserStatusPayload {
  status: "ACTIVE" | "SUSPENDED";
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
}

export interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  permissions: UserPermission[];
  roles: UserRole[];
  /** Whether `permissions` has been loaded for the signed-in user. */
  accessStatus: "idle" | "loading" | "ready" | "failed";
}

export interface UserPermission {
  id: string;
  module: string;
  action: string;
  key: string;
  isActive: boolean;
}

export interface UserRole {
  id: string;
  name: string;
  code: string;
}

export interface UserAccessResponse {
  result: {
    id: string;
    name: string;
    email: string;
    lastLoginAt: string;
    roles: UserRole[];
    permissions: UserPermission[];
  };
}

export interface UsersState {
  users: User[];
  currentUser: User | null;
  isLoading: boolean;
  error: string | null;
}

export interface LoginResponse {
  user: AuthUser;
}

export interface ProfileResponse {
  profile: AuthUser;
}

export interface UsersListResponse {
  users: User[];
}

export interface UserResponse {
  user: User;
}