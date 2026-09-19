import Cookies from 'js-cookie'

const TokenKey = 'vue_admin_template_token'
const LoginExpire = 'login_expire'
const UserInfoKey = 'blog_manager_user_info'

export function getToken() {
  return Cookies.get(TokenKey) == null ? '' : Cookies.get(TokenKey)
}

export function setToken(token) {
  return Cookies.set(TokenKey, token)
}

export function removeToken() {
  return Cookies.remove(TokenKey)
}
export function getLoginExpire() {
  return Cookies.get(LoginExpire)
}

export function setLoginExpire(loginExpire) {
  return Cookies.set(LoginExpire, loginExpire)
}

/**
 * 登录接口返回的用户信息持久化到 localStorage
 * 刷新页面后可直接恢复用户信息，无需再次调用用户信息接口
 */
export function getUserInfo() {
  const userInfo = localStorage.getItem(UserInfoKey)
  if (userInfo == null || userInfo === '') {
    return null
  }
  try {
    return JSON.parse(userInfo)
  } catch (e) {
    console.error('用户信息解析失败：', e)
    return null
  }
}

export function setUserInfo(userInfo) {
  localStorage.setItem(UserInfoKey, JSON.stringify(userInfo))
}

export function removeUserInfo() {
  localStorage.removeItem(UserInfoKey)
}
