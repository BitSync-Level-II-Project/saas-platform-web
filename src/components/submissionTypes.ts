export type SubmissionStatus = 'Pending' | 'Approved' | 'Rejected';
export type SubmissionSource = 'Worker' | 'Stationed phone';

export interface Submission {
  id: string;
  taskCode: string;
  taskTitle: string;
  submittedBy: string;
  site: string;
  source: SubmissionSource;
  submittedAt: string;
  status: SubmissionStatus;
  exception: boolean;
  data: { label: string; value: string }[];
  reviewNote: string;
}
