import { Gender, Sport } from './league';

export interface LogoSuggestion {
  teamName: string;
  eps: string;
  logoImage: File;
  senderEmail: string;
  url?: string;
  sport?: Sport;
  gender?: Gender;
} 
