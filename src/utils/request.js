import { ajaxHeadersTokenKey } from '@/settings'
import store from '@/store'
import { getToken, removeToken, setLoginExpire, setToken } from '@/utils/auth'
import axios from 'axios'
import { Message } from 'element-ui'
import router from '../router/index'

// create an axios instance
const service = axios.create({
  baseURL: process.env.VUE_APP_BASE_API, // url = base url + request url
  // withCredentials: true, // send cookies when cross-domain requests
  timeout: 5000 // request timeout
})
// 登录超时/未授权：清空登录态并跳转到登录页
function handleLoginExpire() {
  setLoginExpire(true) // 设置超时标识，登录页会弹出提示
  store.commit('user/SET_LOGINEXPIRRE', true)
  store.commit('user/SET_USERINFO', null)
  store.commit('user/SET_TOKEN', '')
  removeToken()
  if (router.currentRoute.path !== '/login') {
    router.push('/login')
  }
}

// request interceptor
service.interceptors.request.use(
  config => {
    // do something before request is sent
    // 登录接口等无需携带token的请求，通过skipToken跳过
    if (store.getters.token && !config.skipToken) {
      // let each request carry token
      // [ajaxHeadersTokenKey] is a custom headers key
      // please modify it according to the actual situation
      config.headers[ajaxHeadersTokenKey] = getToken()
    }
    return config
  },
  error => {
    // do something with request error
    console.log(error) // for debug
    return Promise.reject(error)
  }
)

// response interceptor
service.interceptors.response.use(
  /**
   * If you want to get http information such as headers or status
   * Please return  response => response
  */

  /**
   * Determine the request status by custom code
   * Here is just an example
   * You can also judge the status by HTTP Status Code
   */
  response => {
    const res = response.data
    // 服务端通过响应头x-auth-token返回token（登录成功、token续期），在此统一持久化
    const newToken = response.headers[ajaxHeadersTokenKey]
    if (newToken && res && res.code === 200) {
      setToken(newToken)
      store.commit('user/SET_TOKEN', newToken)
    }
    // if the custom code is not 20000, it is judged as an error.
    if (res && res.code !== 200) {
      if (res.code === 401) {
        // token失效/登录超时
        handleLoginExpire()
        return Promise.resolve(response)
      } else {
        Message({
          message: res.message || 'Error',
          type: 'error',
          duration: 5 * 1000
        })
      }
    } else {
      return response
    }
  },
  error => {
    console.log('err' + error) // for debug
    // http状态码401，登录超时处理
    if (error.response && error.response.status === 401) {
      handleLoginExpire()
    }
    Message({
      message: error.message,
      type: 'error',
      duration: 5 * 1000
    })
    error.handled = true // 已统一提示，调用方无需重复提示
    return Promise.reject(error)
  }
)

export default service
