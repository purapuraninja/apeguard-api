module.exports = {
  apps: [{
    name: 'apeguard-api',
    script: 'npm',
    args: 'start',
    env_file: '.env',
    env: {
      PORT: 3100
    }
  }]
}
