import {
  AuthResponseDTO,
  AuthSession,
  LoginRequestDTO,
  RegisterRequestDTO,
} from '../../data/types';

export interface IAuthService {
  restoreSession(): Promise<AuthSession | null>;
  login(payload: LoginRequestDTO): Promise<AuthResponseDTO>;
  register(payload: RegisterRequestDTO): Promise<AuthResponseDTO>;
  logout(): Promise<void>;
}
