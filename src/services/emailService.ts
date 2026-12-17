/**
 * Email Dispatch Service for SiteTrace
 * Connects to the authenticated NestJS Backend (`saas-platform-api`)
 * to deliver activation emails without exposing credentials or tokens to third parties.
 */

import { getApiBaseUrl, getAuthHeaders } from './apiBaseUrl';

export interface SendActivationEmailParams {
  toEmail: string;
  managerName: string;
  workspaceCode: string;
  activationUrl: string;
}

export const sendActivationEmail = async ({
  toEmail,
  managerName,
  workspaceCode,
  activationUrl,
}: SendActivationEmailParams): Promise<{ success: boolean; message: string }> => {
  const cleanEmail = toEmail.trim();
  const backendApiUrl = `${getApiBaseUrl()}/auth/resend-activation`;

  try {
    const backendRes = await fetch(backendApiUrl, {
      method: 'POST',
      headers: getAuthHeaders({
        'Content-Type': 'application/json',
      }),
      body: JSON.stringify({
        name: managerName,
        email: cleanEmail,
        workspaceCode,
        activationUrl,
      }),
    });

    const data = (await backendRes.json().catch(() => null)) as {
      success?: boolean;
      message?: string;
    } | null;

    if (backendRes.ok && data?.success) {
      return {
        success: true,
        message: data.message || `Activation email dispatched to ${cleanEmail}.`,
      };
    }

    return {
      success: false,
      message:
        data?.message ||
        'Unable to send the activation email right now. Please copy the direct activation link below or try again.',
    };
  } catch {
    return {
      success: false,
      message:
        'Could not reach the backend mail service. Please check your connection or copy the direct activation link below.',
    };
  }
};

/**
 * Generates a direct Gmail compose link so the admin can also send the activation directly from their own Gmail.
 */
export const getGmailComposeUrl = ({
  toEmail,
  managerName,
  workspaceCode,
  activationUrl,
}: SendActivationEmailParams): string => {
  const subject = encodeURIComponent(`SiteTrace Account Activation - Workspace ${workspaceCode}`);
  const body = encodeURIComponent(
    `Hello ${managerName},\n\nYou have been invited to SiteTrace for workspace ${workspaceCode}.\n\nPlease click the link below to set your password and activate your account:\n${activationUrl}\n\nBest regards,\nSiteTrace Operations Team`,
  );
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(toEmail)}&su=${subject}&body=${body}`;
};
