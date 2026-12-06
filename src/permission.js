import { getLoginExpire, getToken } from '@/utils/auth'; // get token from cookie
import getPageTitle from '@/utils/get-page-title'
import { Message } from 'element-ui'
import NProgress from 'nprogress'; // progress bar
import 'nprogress/nprogress.css'; // progress bar style
import router from './router'
import store from './store'

NProgress.configure({ showSpinner: false }) // NProgress Configuration

const whiteList = ['/login', '/auth-redirect'] // no redirect whitelist

router.beforeEach(async(to, from, next) => {
  // start progress bar
  NProgress.start()

  // set page title
  document.title = getPageTitle(to.meta.title)
  // determine whether the user has logged in
  const hasToken = getToken()
  const loginExpire = getLoginExpire()

  if (hasToken && loginExpire === 'false') {
    if (to.path === '/login') {
      // if is logged in, redirect to the home page
      next({ path: '/' })
      NProgress.done() // hack: https://github.com/PanJiaChen/vue-element-admin/pull/2939
    } else {
      // 用户信息（含角色、权限码）已随登录接口返回；这里判断是否已根据用户信息生成过动态路由
      const hasUserInfo = store.getters.userInfo != null
      const hasAccessedRoutes = store.getters.addRoutes && store.getters.addRoutes.length > 0
      if (hasUserInfo && hasAccessedRoutes) {
        next()
      } else {
        try {
          // get user info
          // note: roles必须为角色编码数组，如 ['administrator'] 或 ['administrator','auditor']
          // 用户信息取自登录接口的返回值（本地缓存），并获取生成笔记分类路由所需的分类列表
          const { roles, categoryList } = await store.dispatch('user/getInfo')
          const accessRoutes = await store.dispatch('permission/generateRoutes', { roles, categoryList })
          router.addRoutes(accessRoutes)

          // hack method to ensure that addRoutes is complete
          // set the replace: true, so the navigation will not leave a history record
          next({ ...to, replace: true })
        } catch (error) {
          // remove token and go to login page to re-login
          await store.dispatch('user/resetToken')
          Message.error({ message: error || 'Has Error' })
          next(`/login?redirect=${to.path}`)
          NProgress.done()
        }
      }
    }
  } else {
    /* has no token*/
    if (whiteList.indexOf(to.path) !== -1) {
      // in the free login whitelist, go directly
      next()
    } else {
      // other pages that do not have permission to access are redirected to the login page.
      next(`/login?redirect=${to.path}`)
      NProgress.done()
    }
  }
})

router.afterEach(() => {
  // finish progress bar
  NProgress.done()
})
