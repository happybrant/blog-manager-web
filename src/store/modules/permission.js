import { asyncRoutes, constantRoutes, noteRoutes } from '@/router'

/**
 * Use meta.role to determine if the current user has permission
 * @param roles
 * @param route
 */
function hasPermission(roles, route) {
  if (route.meta && route.meta.roles) {
    return roles.some((role) => route.meta.roles.includes(role))
  } else {
    return true
  }
}

/**
 * Filter asynchronous routing tables by recursion
 * @param routes asyncRoutes
 * @param roles
 */
export function filterAsyncRoutes(routes, roles) {
  const res = []

  routes.forEach((route) => {
    const tmp = { ...route }
    if (hasPermission(roles, tmp)) {
      if (tmp.children) {
        tmp.children = filterAsyncRoutes(tmp.children, roles)
      }
      res.push(tmp)
    }
  })

  return res
}

// 笔记分类节点生成路由时需要保证：
// 1、path唯一，同一个层级中分类编码重复时只保留第一个，否则菜单key重复（Duplicate keys detected）；
// 2、name唯一，避免分类同名时Vue Router报路由重复定义（使用分类id，id缺失时退回编码）；
// 3、不直接修改noteRoutes等路由配置对象，避免多次生成路由时互相污染
export function fnAddDynamicMenuRoutes(menuList = [], routes = [], nameSuffix = '') {
  // 用于保存普通路由数据
  const temp = []
  // 用于保存存在子路由的路由数据
  let route = []
  // 同一层级已生成的分类编码，用于过滤重复分类
  const generatedCodes = []
  // 遍历数据
  for (let i = 0; i < menuList.length; i++) {
    const item = menuList[i] || {}
    // 分类编码为空时无法生成路由，直接跳过
    if (item.code == null || item.code === '') {
      continue
    }
    // 同一层级中分类编码重复时只保留第一个，避免生成相同path的路由
    if (generatedCodes.indexOf(item.code) > -1) {
      console.warn('笔记分类编码重复，已跳过重复的分类：', item.code, item.name)
      continue
    }
    generatedCodes.push(item.code)
    const uniqueKey = item.id != null ? item.id : item.code
    const routeName = 'NoteCategory_' + uniqueKey + nameSuffix
    // 存在子路由，则递归遍历，并返回数据作为 children 保存
    if (item.children && item.children.length > 0) {
      // 获取路由的基本格式
      route = getRoute(item, routeName)
      // 递归处理子路由数据，并返回，将其作为路由的 children 保存
      route.children = fnAddDynamicMenuRoutes(item.children, [], nameSuffix)
      // 保存存在子路由的路由
      routes.push(route)
    } else {
      // 保存普通路由
      temp.push(getRoute(item, routeName))
    }
  }
  // 返回路由结果
  return routes.concat(temp)
}

// 返回路由的基本格式
function getRoute(item, name) {
  // 路由基本格式
  const route = {
    // 路由的路径，使用分类编码，保证不同分类的路由互不相同
    path: '/note/list/' + item.code,
    // 路由名，使用分类id保证唯一
    name: name,
    // 路由所在组件
    component: () => import('@/views/blog/list'),
    meta: {
      title: item.name,
      icon: 'list'
    },
    // 路由的子路由
    children: []
  }
  // 返回 route
  return route
}

const state = {
  routes: [],
  addRoutes: []
}

const mutations = {
  SET_ROUTES: (state, routes) => {
    state.addRoutes = routes
    state.routes = constantRoutes.concat(routes)
  }
}

// 复制笔记路由，并将根据分类动态生成的路由加载到笔记列表下面
// 注意：不能直接修改noteRoutes配置对象，否则多次生成路由时会互相污染
function createNoteRoutes(categoryList, nameSuffix) {
  const noteRoutesCopy = {
    ...noteRoutes,
    // 复制一层children，避免修改原始路由配置
    children: noteRoutes.children.map(child => ({ ...child }))
  }
  // 笔记列表路由
  const listRoute = noteRoutesCopy.children.find(child => child.name === '笔记列表') || noteRoutesCopy.children[0]
  if (listRoute) {
    listRoute.children = fnAddDynamicMenuRoutes(
      Array.isArray(categoryList) ? categoryList : [],
      [],
      nameSuffix
    )
  }
  return noteRoutesCopy
}

// 记录动态路由的生成次数，用于生成唯一的路由名（route name重复时Vue Router会报路由重复定义的警告）
let generateTimes = 0

const actions = {
  generateRoutes({ commit }, { roles, categoryList }) {
    return new Promise((resolve) => {
      let accessedRoutes
      if (roles.includes('admin')) {
        accessedRoutes = asyncRoutes || []
      } else {
        accessedRoutes = filterAsyncRoutes(asyncRoutes, roles)
      }
      // 根据分类动态生成笔记分类路由
      const nameSuffix = generateTimes > 0 ? '_' + generateTimes : ''
      generateTimes++
      const dynamicNoteRoutes = createNoteRoutes(categoryList, nameSuffix)
      // 先移除笔记路由
      accessedRoutes = accessedRoutes.filter(item => item.name !== '笔记')
      // 将笔记路由加载到路由中
      accessedRoutes.unshift(dynamicNoteRoutes)
      commit('SET_ROUTES', accessedRoutes)
      resolve(accessedRoutes)
    })
  }

}

export default {
  namespaced: true,
  state,
  mutations,
  actions
}
