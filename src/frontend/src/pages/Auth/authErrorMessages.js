// User-facing messages for Google/Facebook sign-in failures on the login page.
// Errors come either from the Firebase client SDK (`auth/...` codes) or from the
// AuraTune token exchange (`status` plus an optional backend `code`).

const CANCELLED_CODES = new Set(['auth/popup-closed-by-user', 'auth/user-cancelled'])

/** The user closed or cancelled the provider popup: a notice is enough, nothing went wrong. */
export const isOAuthPopupCancellation = (error) => CANCELLED_CODES.has(error?.code)

const NETWORK_TEXT = /failed to fetch|networkerror|network request failed|load failed/

const currentHost = () => (typeof window !== 'undefined' && window.location?.hostname) || 'hiện tại'

export const getFirebaseAuthErrorMessage = (error, provider = 'google') => {
  const providerName = provider === 'facebook' ? 'Facebook' : 'Google'
  const text = [error?.message, error?.customData?.message].filter(Boolean).join(' ').toLowerCase()
  if (error?.name === 'QuotaExceededError' || text.includes('full disk') || text.includes('indexeddb')) {
    return 'Trình duyệt không đủ dung lượng để lưu phiên đăng nhập. Hãy giải phóng dung lượng ổ đĩa, tải lại trang và thử lại.'
  }
  if (text.includes('thiếu cấu hình firebase')) return error.message

  if (error?.code === 'auth/cancelled-popup-request') return `Đang có yêu cầu đăng nhập ${providerName} khác. Hãy chờ popup hiện tại hoặc đóng popup rồi thử lại.`

  const messages = {
    'auth/argument-error': `Cấu hình đăng nhập ${providerName} chưa hợp lệ. Hãy kiểm tra cấu hình Firebase phía giao diện rồi khởi động lại ứng dụng.`,
    'auth/internal-error': `Firebase gặp lỗi nội bộ khi đăng nhập ${providerName}. Hãy kiểm tra kết nối và dung lượng lưu trữ của trình duyệt rồi thử lại.`,
    'auth/invalid-api-key': 'Cấu hình Firebase không hợp lệ. Hãy kiểm tra VITE_FIREBASE_API_KEY trong src/frontend/.env.',
    'auth/operation-not-allowed': `Đăng nhập ${providerName} chưa được bật trong Firebase Console.`,
    'auth/configuration-not-found': `Firebase Authentication chưa bật nhà cung cấp ${providerName}. Hãy bật ${providerName} trong Firebase Console > Authentication > Sign-in method.`,
    'auth/unauthorized-domain': `Tên miền ${currentHost()} chưa có trong Authorized domains của Firebase Authentication.`,
    'auth/invalid-oauth-client-id': `OAuth client của ${providerName} trong Firebase Console không hợp lệ. Hãy kiểm tra Web client ID/secret.`,
    'auth/invalid-credential': `Thông tin xác thực ${providerName} không hợp lệ hoặc đã hết hạn. Hãy thử lại.`,
    'auth/user-disabled': `Tài khoản ${providerName} này đã bị vô hiệu hóa trong Firebase.`,
    'auth/admin-restricted-operation': `Firebase đang chặn tạo tài khoản mới bằng ${providerName}. Hãy kiểm tra cài đặt User actions trong Firebase Authentication.`,
    'auth/operation-not-supported-in-this-environment': `Trình duyệt hoặc môi trường hiện tại không hỗ trợ đăng nhập ${providerName} bằng popup. Hãy mở ứng dụng qua http(s) và bật lưu trữ trình duyệt.`,
    'auth/timeout': `Hết thời gian chờ phản hồi từ ${providerName}. Hãy thử lại.`,
    'auth/popup-blocked': `Trình duyệt đã chặn cửa sổ đăng nhập ${providerName}. Hãy cho phép popup rồi thử lại.`,
    'auth/network-request-failed': 'Không thể kết nối tới Firebase. Hãy kiểm tra mạng rồi thử lại.',
    'auth/too-many-requests': 'Bạn đã thử đăng nhập quá nhiều lần. Hãy chờ một lúc rồi thử lại.',
    'auth/web-storage-unsupported': 'Trình duyệt không cho phép lưu phiên đăng nhập. Hãy bật storage cho trang này hoặc thử trình duyệt khác.',
  }
  if (messages[error?.code]) return messages[error.code]
  if (error?.code === 'FACEBOOK_IDENTITY_LINK_CONFLICT') return 'Danh tính Firebase này thuộc tài khoản AuraTune khác. Hãy đăng nhập vào đúng tài khoản AuraTune rồi liên kết lại.'
  if (error?.code === 'FACEBOOK_ALREADY_LINKED') return 'Tài khoản Facebook này đã được liên kết với một tài khoản AuraTune khác.'
  if (error?.code === 'ACCOUNT_DISABLED') return 'Tài khoản AuraTune này đã bị vô hiệu hóa. Hãy liên hệ quản trị viên.'
  if (error?.code === 'ACCOUNT_TEMPORARILY_LOCKED') return 'Tài khoản AuraTune này đang bị khóa tạm thời. Hãy thử lại sau.'
  if (error?.code === 'FIREBASE_ADMIN_CONFIGURATION_ERROR') return 'Máy chủ AuraTune chưa được cấu hình Firebase Admin (FIREBASE_PROJECT_ID và service account). Hãy báo quản trị viên.'
  if (error?.code === 'EMAIL_VERIFICATION_REQUIRED') return provider === 'facebook' && error.message ? error.message : `Tài khoản ${providerName} cần có email đã xác minh mới đăng nhập được.`
  if (error?.code === 'GOOGLE_IDENTITY_LINK_CONFLICT') return 'Tài khoản Google này đang được liên kết với tài khoản AuraTune khác.'
  if (error?.code === 'UNSUPPORTED_IDENTITY_PROVIDER') return `Máy chủ AuraTune không chấp nhận phương thức đăng nhập ${providerName} này.`
  // A fetch that never reached the backend (server down, wrong VITE_API_BASE_URL or
  // an origin the backend's CORS list rejects) surfaces only as a TypeError.
  if (error?.name === 'TypeError' || (!error?.code && !error?.status && NETWORK_TEXT.test(text))) {
    return 'Không thể kết nối tới máy chủ AuraTune. Hãy kiểm tra backend đang chạy và địa chỉ API rồi thử lại.'
  }
  if (error?.status >= 500) return 'Máy chủ đăng nhập AuraTune đang gặp lỗi. Hãy thử lại sau.'
  if (error?.status === 401) return `Máy chủ không xác minh được phiên ${providerName}. Hãy đăng nhập lại rồi thử lại.`
  if (error?.status === 403) return `Tài khoản ${providerName} chưa đủ điều kiện đăng nhập AuraTune. Hãy kiểm tra email xác minh.`
  const detail = error?.code || (error?.status ? `HTTP ${error.status}` : '')
  return `Đăng nhập ${providerName} thất bại${detail ? ` (${detail})` : ''}. Hãy kiểm tra cấu hình và kết nối rồi thử lại.`
}
