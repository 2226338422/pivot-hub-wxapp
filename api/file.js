const { request, upload } = require('../utils/request')

function uploadFile(filePath, module, type, acl, onProgress) {
  return upload({
    url: '/system/file/upload',
    filePath,
    name: 'file',
    formData: {
      module,
      type,
      acl
    },
    onProgress
  })
}

function getFileUrls(uuids) {
  return request({
    url: '/system/file/url',
    data: { uuids: uuids.join(',') }
  })
}

module.exports = { uploadFile, getFileUrls }
