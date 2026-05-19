import type { AppRole } from "@/lib/auth";

export type Position = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
};

export type DbUser = {
  id: string;
  login: string;
  passwordHash: string;
  lastName: string;
  firstName: string;
  middleName: string | null;
  role: AppRole;
  positionId: string | null;
  positionName: string | null;
  createdAt: number;
  updatedAt: number;
};

export type Feedback = {
  id: string;
  requestNumber: string;
  authorUserId: string;
  targetUserId: string;
  score: number;
  comment: string | null;
  createdAt: number;
  updatedAt: number;
};

export type QuickReply = {
  id: string;
  text: string;
  createdAt: number;
  updatedAt: number;
};
