import { ENV } from './config';
import { HttpMemberService } from './members/httpMemberAdapter';
import { MockMemberService } from './members/mockMemberAdapter';
import { IMemberService } from './members/types';

export type { IMemberService };

export const memberService: IMemberService = ENV.USE_MOCK_API
  ? new MockMemberService()
  : new HttpMemberService();
