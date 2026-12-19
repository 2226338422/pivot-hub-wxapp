# 枢集微信小程序

PivotHub 的微信原生小程序，使用邮箱验证码登录，与 Web 端共用用户和菜单权限。小程序的客户端类型为 `clientType = 3`，登录会话与 Web 端分开管理。

## 本地启动

1. 使用微信开发者工具导入包含 [project.config.json](project.config.json) 的项目根目录。运行小程序无需安装 npm 依赖。
2. 确认开发环境的 Gateway 和 System 服务可用。首次登录需要后端能发送验证码邮件。
3. 在 [config/index.js](config/index.js) 中核对 `BASE_URLS`，选择普通编译。默认入口为登录页。
4. 输入邮箱和 6 位验证码。登录成功后进入首页，再次启动时会用本地凭证获取当前用户信息。

| 微信环境 | 当前配置 | 使用说明 |
| --- | --- | --- |
| 开发版 `develop` | `http://127.0.0.1:10010/api` | 适用于网关运行在开发电脑上的情况。真机调试时改为手机可访问的网关地址 |
| 体验版 `trial` | 留空 | 发布前填写体验环境的 Nginx 对外 HTTPS 地址，包含 `/api` |
| 正式版 `release` | 留空 | 发布前填写生产环境的 Nginx 对外 HTTPS 地址，包含 `/api` |

接口模块只写 `/system/...`。开发版默认直连本地网关，例如获取用户信息的完整地址是 `http://127.0.0.1:10010/api/system/user/getUserInfo`。

体验版和正式版通过 HTTPS 请求 Nginx。Nginx 保留 `/api` 前缀，将请求转发给网关，再由网关路由到对应的微服务。微信小程序的请求和上传合法域名应填写 Nginx 对外提供的域名。

## 当前功能

| 模块 | 已接入后端 | 仍使用本地示例 |
| --- | --- | --- |
| 登录 | 邮箱验证码、登录、会话恢复、双 Token 刷新 | — |
| 首页 | 昵称、邮箱、头像、快捷入口权限校验 | 系统公告 |
| 功能 | 当前用户的授权菜单、功能入口校验 | 社区、系统管理、地图、消息通知、公告和生活助手共 16 个功能页的业务内容 |
| 我的 | 昵称、邮箱、退出登录 | 个人资料编辑、头像选择预览、换绑邮箱 |

首页固定展示地图、待办清单、记账和天气订阅四个入口，点击时检查访问权限。示例页面的修改只保留在当前页面中。地图和天气页面不请求定位或实时数据。

## 代码入口

| 路径 | 职责 |
| --- | --- |
| [app.js](app.js) · [app.json](app.json) · [app.wxss](app.wxss) | 启动恢复、页面注册、全局组件和样式 |
| [pages/](pages/) · [components/](components/) | 页面交互、公共布局、底部导航、图标和加载状态 |
| [api/](api/) | 按模块定义后端接口及参数 |
| [store/index.js](store/index.js) | 统一导出认证、用户和菜单状态，协调会话切换时的清理 |
| [utils/request.js](utils/request.js) | 普通请求、文件上传、认证头、凭证刷新和重试 |
| [utils/storage.js](utils/storage.js) · [constants/storageKeys.js](constants/storageKeys.js) | 本地缓存读写和缓存键定义 |
| [utils/navigation.js](utils/navigation.js) · [data/features.js](data/features.js) | 登录拦截、页面跳转、功能编码与路径映射 |
| [utils/fileUrl.js](utils/fileUrl.js) | 文件地址查询、内存缓存和并发去重 |

### 读取共享状态

以 `pages/home/index.js` 所在目录为例，业务页面通过 Store 获取当前用户和授权菜单。

```js
const { authStore, userStore, menuStore } = require('../../store/index')
async function getHomeData() {
  if (!authStore.isLoggedIn()) return null
  const user = userStore.getUserInfo()
  const menus = await menuStore.loadMenus()
  return { user, menus }
}
```

- `authStore.isLoggedIn()` 要求本地会话和已验证的用户信息同时存在。
- `userStore.getUserInfo()` 返回当前用户的 UUID、昵称、邮箱和头像文件 ID，未加载时返回 `null`。
- `menuStore.loadMenus()` 获取授权菜单，`menuStore.getMenu(code)` 读取已加载的菜单项。
- 页面表单、弹窗等临时数据保存在页面自身的 `data` 中。

### 登录与会话

启动时，[认证模块](store/modules/auth.js) 恢复本地凭证。[登录页](pages/login/index.js) 有凭证时调用 `getUserInfo`，验证成功后保存用户信息、异步预加载菜单，并进入首页或登录前的目标页。无凭证时直接展示登录表单。

| 请求结果 | 小程序处理 |
| --- | --- |
| HTTP 401 且业务码为 `40302` | 刷新双 Token，更新成功后重试原请求一次。同一会话的并发请求共用刷新结果 |
| 当前凭证返回 `40301`，或刷新接口明确拒绝凭证 | 清除会话，返回登录页 |
| 验证时断网或服务暂时不可用 | 保留凭证，登录页显示重试入口 |

小程序保存令牌过期时间，刷新由网关响应触发。用户从「我的」退出时，先请求服务端注销当前客户端会话，再清理本地状态。网络失败时仍会本地退出，并提示服务端注销未确认。

### 本地缓存

| 常量 | Storage Key | 内容 |
| --- | --- | --- |
| `AUTH_SESSION` | `pivot-hub-wxapp-auth` | 双 Token、客户端类型、有效期和过期时间 |
| `LOGIN_CODE_COOLDOWN` | `pivot-hub-wxapp-code-cooldown` | 邮箱和验证码重发倒计时截止时间 |

登录凭证由认证模块统一读写。其他持久化数据通过 `storage.get`、`storage.set`、`storage.remove` 操作。用户信息、授权菜单和文件地址只存在内存中。切换账号或退出登录时清理这些数据，正常刷新 Token 时保留。

## 接入新功能

### 页面与菜单

1. 在 `pages/` 下创建页面，并在 [app.json](app.json) 注册路径。普通详情页可由业务页面直接跳转。
2. 对于授权菜单入口，在 [data/features.js](data/features.js) 添加 `code`、`name` 和 `path`。例如 `life_todo` 对应 `/pages/life/todo/index`。
3. 在后端配置相同的菜单编码、`wxappUrl` 和 `wxappIcon`，并为相应角色授权。已有数据库可对照后端仓库的 `pivot-hub-pojo/src/main/resources/sql/system/init-system-data-11.sql` 核对字段和数据。
4. 通过 `navigation.openFeature(code)` 打开功能。目标页可复用 [utils/feature-page.js](utils/feature-page.js) 的页面访问检查。

功能页只展示后端已授权且编码与本地路径匹配的菜单。排查菜单缺失时，先看授权树返回值，再核对功能映射和页面注册。菜单分组当前展示直属子项。

### 文件上传与展示

[api/file.js](api/file.js) 提供通用上传接口。以下示例展示如何在页面中上传头像并获取预览地址。个人资料页目前仅做本地预览，尚未接入此流程。

```js
const { uploadFile } = require('../../api/file')
const { fileUrl } = require('../../utils/fileUrl')

async function uploadAvatar(tempFilePath) {
  const file = await uploadFile(tempFilePath, 'Avatar', 'avatar', 'public')
  return { avatarFileId: file.uuid, previewUrl: await fileUrl(file.uuid) }
}
```

业务数据保存文件 UUID。展示时用 `fileUrl(uuid)` 查询单个地址，或用 `fileUrls(uuids)` 批量查询。工具会合并同一文件的并发请求，在带 `Expires` 的签名地址到期前 60 秒将缓存视为过期，下次使用时重新查询。首页头像加载失败时回退到昵称或邮箱首字符。

### 图标维护

```xml
<app-icon name="icon-wallet" color="primary" size="40" />
```

图标字体内嵌在 [assets/iconfont/iconfont.wxss](assets/iconfont/iconfont.wxss)。修改字形时使用 Python 和 fonttools 运行 [tools/generate-iconfont.py](tools/generate-iconfont.py) 重新生成样式。`tools/` 已从小程序上传包中排除。

## 接口清单

以下路径均相对于 `BASE_URLS`。验证码、登录和刷新接口无需携带 AccessToken，其余请求由请求层添加 Bearer 凭证。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| POST | `/system/auth/mail/code` | 发送验证码，查询参数为 `email` 和 `scene=login` |
| POST | `/system/auth/login/email` | 提交邮箱、验证码和 `clientType=3` |
| POST | `/system/auth/refresh` | 使用 RefreshToken 换取新凭证 |
| POST | `/system/auth/logout` | 注销当前客户端会话 |
| GET | `/system/user/getUserInfo` | 获取当前用户信息 |
| GET | `/system/menu/getCurrentUserMenuTree` | 获取授权菜单树 |
| GET | `/system/file/url` | 按逗号分隔的 `uuids` 查询文件地址 |
| POST | `/system/file/upload` | 上传文件，表单字段为 `file`、`module`、`type`、`acl` |
