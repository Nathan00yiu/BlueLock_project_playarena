import type { GameSaveState } from "@/store/gameStore";

export interface AdminDashboardStats {
  totalAccounts: number;
  active7d: number;
  devAccounts: number;
  bannedAccounts: number;
  totalPvpMatches: number;
  totalScoutPulls: number;
}

export interface AdminAccountSummary {
  id: string;
  accountNo: string;
  displayName: string;
  role: "USER" | "DEV";
  status: "ACTIVE" | "BANNED";
  banReason: string | null;
  createdAt: string;
  lastLoginAt: string;
  gems: number;
  trainingData: number;
  pityCount: number;
  ownedCardCount: number;
  matchesWon: number;
  totalPulls: number;
  teamOvr: number;
  pvpRating: number;
  pvpWins: number;
  pvpLosses: number;
}

export interface AdminAccountDetail extends AdminAccountSummary {
  pvpDraws: number;
  saveData: Partial<GameSaveState>;
  updatedAt: string | null;
}

export interface AdminAuditLogEntry {
  id: string;
  adminAccountNo: string;
  targetAccountNo: string | null;
  action: string;
  details: Record<string, unknown>;
  createdAt: string;
}
