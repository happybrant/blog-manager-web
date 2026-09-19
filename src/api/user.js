import request from '@/utils/request'

// 用户登录
// token（登录凭证）通过响应头 x-auth-token 返回
// 用户信息（含角色编码 roleCodes、权限码 permissions）在响应体 data 中返回
export function login(data) {
  return request({
    url: '/security/user/login',
    method: 'post',
    data,
    skipToken: true // 登录接口无需携带旧 token
  })
}

export function logout() {
  return request({
    url: '/security/user/logout',
    method: 'post'
  })
}

// 查询用户列表
export function getUserListPager(data) {
  return request({
    url: '/security/user/pageList',
    method: 'post',
    data: data,
    withCredentials: false
  })
}
// 新增用户
export function addUser(data) {
  return request({
    url: '//security/user/add',
    method: 'post',
    data: data,
    withCredentials: false
  })
}

// 更新用户
export function updateUser(data) {
  return request({
    url: '/security/user/update',
    method: 'post',
    data: data,
    withCredentials: false
  })
}
// 更新用户登录密码
export function updatePwd(data) {
  return request({
    url: '/security/user/updatePwd',
    method: 'post',
    data: data,
    withCredentials: false
  })
}
// 删除用户
export function deleteUser(data) {
  return request({
    url: '/user/delete',
    method: 'post',
    data: data,
    withCredentials: false
  })
}
// 重置密码
export function resetPwd(data) {
  return request({
    url: '/user/resetPwd',
    method: 'get',
    params: data,
    withCredentials: false
  })
}
