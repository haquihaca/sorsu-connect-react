export class AppError extends Error {
  field?: string
  constructor(message: string, field?: string) {
    super(message)
    this.field = field
  }
}

export function getAuthMessage(err: unknown): string {
    if (err instanceof AppError) return err.message
  const code = (err as { code?: string })?.code ?? ''
  console.error(err)
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password.'
    case 'auth/invalid-email':
      return 'Please enter a valid email address.'
    case 'auth/email-already-in-use':
      return 'That email is already registered.'
    case 'auth/weak-password':
      return 'Password must be at least 8 characters.'
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.'
    case 'auth/network-request-failed':
      return 'Network problem. Check your internet connection.'
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled in Firebase.'
    case 'auth/requires-recent-login':
      return 'Please sign in again, then retry.'
    case 'permission-denied':
      return 'You do not have permission to do that.'
    default:
      return 'Something went wrong. Please try again.'
  }
}