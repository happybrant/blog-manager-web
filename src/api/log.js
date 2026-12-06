import request from '@/utils/request'

// 查询日志列表
export function getLogListPager(data) {
  return request({
    url: '/security/log/pageList',
    method: 'post',
    data: data,
    withCredentials: false
  })
}
export function getLogById(data) {
  return request({
    url: '/security/accessLog/getLogById',
    method: 'get',
    params: data,
    withCredentials: false
  })
}

export function getStatisticData() {
  return request({
    url: '/security/log/statistics',
    method: 'get'
  })
}

