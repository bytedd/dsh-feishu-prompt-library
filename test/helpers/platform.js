export const posixCliTest = process.platform === 'win32'
  ? { skip: 'This fake lark-cli uses a POSIX shell; Windows path behavior is covered separately.' }
  : {}
