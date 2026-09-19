import { addUser, deleteUser, getUserListPager, login, logout, resetPwd, updatePwd, updateUser } from '@/api/user'
import { resetRouter } from '@/router'
import { ajaxHeadersTokenKey } from '@/settings'
import { getToken, getUserInfo, removeToken, removeUserInfo, setLoginExpire, setUserInfo } from '@/utils/auth'

// 后端角色编码与前端路由roles的映射关系，用于兼容已有路由配置
const ROLE_CODE_MAP = {
  administrator: 'admin'
}

// 根据接口返回的角色编码计算前端路由所需的角色
function resolveRoles(roleCodes) {
  if (!Array.isArray(roleCodes)) {
    return []
  }
  const roles = roleCodes.map(roleCode => ROLE_CODE_MAP[roleCode] || roleCode)
  return Array.from(new Set(roles))
}

// 统一用户信息结构，兼容历史上使用过的展示名字段(displayName)与头像字段(headerUrl)
function normalizeUserInfo(userInfo, previousUserInfo) {
  const info = userInfo || {}
  const previous = previousUserInfo || {}
  const realName = info.realName != null
    ? info.realName
    : (info.displayName != null ? info.displayName : (previous.realName || ''))
  const avatar = info.avatar != null
    ? info.avatar
    : (info.headerUrl != null ? info.headerUrl : (previous.avatar || ''))
  return {
    ...previous,
    ...info,
    id: info.id != null ? info.id : (previous.id || ''),
    username: info.username != null ? info.username : (previous.username || ''),
    email: info.email != null ? info.email : (previous.email || ''),
    realName: realName,
    avatar: avatar,
    // 兼容旧字段名，方便已有页面平滑过渡
    displayName: realName,
    headerUrl: avatar,
    roleCodes: info.roleCodes || previous.roleCodes || [],
    permissions: info.permissions || previous.permissions || []
  }
}

// 用户信息由登录接口返回并持久化，刷新页面后从本地缓存中恢复
const cachedUserInfo = getUserInfo() || {}

const state = {
  token: getToken(),
  name: cachedUserInfo.realName || '',
  avatar: cachedUserInfo.avatar || '',
  loginExpire: false, // 是否登录超时
  roles: resolveRoles(cachedUserInfo.roleCodes),
  permissions: cachedUserInfo.permissions || [], // 权限码，可用于按钮级别的权限控制
  userInfo: getUserInfo()
}

const mutations = {
  SET_TOKEN: (state, token) => {
    state.token = token
  },
  SET_LOGINEXPIRRE: (state, loginExpire) => {
    state.loginExpire = loginExpire
  },
  // 设置用户信息，同时同步名称、头像、角色与权限码，并持久化到本地缓存
  SET_USERINFO: (state, userInfo) => {
    if (userInfo == null) {
      // 退出登录/登录超时时清空用户信息
      state.userInfo = null
      state.name = ''
      state.avatar = ''
      state.roles = []
      state.permissions = []
      removeUserInfo()
      return
    }
    const info = normalizeUserInfo(userInfo, state.userInfo)
    state.userInfo = info
    state.name = info.realName
    state.avatar = info.avatar
    state.roles = resolveRoles(info.roleCodes)
    state.permissions = info.permissions
    setUserInfo(info)
  }
}

const actions = {
  // user login
  login({ commit }, userInfo) {
    const { username, password } = userInfo
    return new Promise((resolve, reject) => {
      login({ account: username.trim(), password: password }).then(response => {
        // token由响应头x-auth-token返回，request响应拦截器中已统一写入cookie与vuex
        const token = (response.headers && response.headers[ajaxHeadersTokenKey]) || ''
        if (!token) {
          return reject(new Error('登录失败：响应头中未获取到token(x-auth-token)'))
        }
        // 用户信息在登录接口的响应体中返回，这里直接写入vuex并持久化
        const user = (response.data && response.data.data) || {}
        if (user.id == null && user.username == null) {
          return reject(new Error('登录失败：响应体中未获取到用户信息'))
        }
        setLoginExpire(false) // 登录成功，重置登录超时标识
        commit('SET_USERINFO', user)
        resolve(response.data)
      }).catch(error => {
        reject(error)
      })
    })
  },

  // get user info
  // 用户信息已随登录接口返回并持久化，这里负责恢复用户信息，并获取生成动态路由所需的笔记分类
  getInfo({ commit, state, dispatch }) {
    return new Promise((resolve, reject) => {
      const user = state.userInfo || getUserInfo()
      if (!user) {
        return reject('Verification failed, please Login again.')
      }
      commit('SET_USERINFO', user)
      commit('SET_LOGINEXPIRRE', false)
      // 获取笔记分类列表用于动态生成笔记分类路由，失败时不阻断登录流程
      dispatch('note/getNoteCategoryList', null, { root: true }).then(response => {
        const categoryList = response && response.data
        resolve({ roles: state.roles, categoryList: Array.isArray(categoryList) ? categoryList : [] })
      }).catch(error => {
        console.error('获取笔记分类列表失败：', error)
        resolve({ roles: state.roles, categoryList: [] })
      })
    })
  },

  // user logout
  logout({ commit, state }) {
    return new Promise((resolve, reject) => {
      logout(state.token).then(() => {
        commit('SET_TOKEN', '')
        commit('SET_USERINFO', null) // 清空用户信息、角色与权限，并移除本地缓存
        commit('permission/SET_ROUTES', [], { root: true }) // 清空动态路由，避免下个用户复用
        removeToken() // must remove  token  first
        resetRouter()

        resolve()
      }).catch(error => {
        reject(error)
      })
    })
  },

  // remove token
  resetToken({ commit }) {
    return new Promise(resolve => {
      removeToken() // must remove  token  first
      commit('SET_TOKEN', '')
      commit('SET_USERINFO', null)
      commit('permission/SET_ROUTES', [], { root: true })
      resolve()
    })
  },
  // 获取用户列表
  getUserListPager: (_, parameters) => {
    return new Promise((resolve, reject) => {
      getUserListPager(parameters)
        .then(response => {
          const { data } = response
          resolve(data)
        })
        .catch(error => {
          reject(error)
        })
    })
  },
  // 新增用户
  addUser: (_, parameters) => {
    return new Promise((resolve, reject) => {
      addUser(parameters)
        .then(response => {
          const { data } = response
          resolve(data)
        })
        .catch(error => {
          reject(error)
        })
    })
  },
  // 更新用户
  updateUser: (_, parameters) => {
    return new Promise((resolve, reject) => {
      updateUser(parameters)
        .then(response => {
          const { data } = response
          resolve(data)
        })
        .catch(error => {
          reject(error)
        })
    })
  },
  // 更新用户登陆密码
  updatePwd: (_, parameters) => {
    return new Promise((resolve, reject) => {
      updatePwd(parameters)
        .then(response => {
          const { data } = response
          resolve(data)
        })
        .catch(error => {
          reject(error)
        })
    })
  },
  // 更新用户
  deleteUser: (_, parameters) => {
    return new Promise((resolve, reject) => {
      deleteUser(parameters)
        .then(response => {
          const { data } = response
          resolve(data)
        })
        .catch(error => {
          reject(error)
        })
    })
  },
  // 重置密码
  resetPwd: (_, parameters) => {
    return new Promise((resolve, reject) => {
      resetPwd(parameters)
        .then(response => {
          const { data } = response
          resolve(data)
        })
        .catch(error => {
          reject(error)
        })
    })
  }
}

export default {
  namespaced: true,
  state,
  mutations,
  actions
}

