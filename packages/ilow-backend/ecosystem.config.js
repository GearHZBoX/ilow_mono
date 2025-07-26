module.exports = {
  apps: [{
    name: 'ilow-backend',
    script: './dist/index.js',
    instances: 2,
    exec_mode: 'cluster',
    instance_var: 'NODE_APP_INSTANCE',
    env: {
      PORT: 3000,
    },
  }]
}