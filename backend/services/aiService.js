const axios = require('axios');

const aiClient = axios.create({
  baseURL: process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000',
  timeout: 15000,
});

aiClient.interceptors.request.use((config) => {
  config.headers['X-Internal-API-Key'] =
    process.env.AI_SERVICE_API_KEY || 'nexaface-internal-ai-key-change-me';
  return config;
});

async function detectFace(frame) {
  const { data } = await aiClient.post('/api/v1/detect', { frame });
  return data;
}

async function enrollFaceFrames(frames) {
  const { data } = await aiClient.post('/api/v1/enroll', { frames });
  return data;
}

async function getLivenessChallenge() {
  const { data } = await aiClient.get('/api/v1/liveness/challenge');
  return data;
}

async function verifyOneToOne({
  enrolledEmbeddings,
  threshold,
  frame,
  livenessFrames,
  challengeType,
}) {
  const { data } = await aiClient.post('/api/v1/verify', {
    enrolledEmbeddings,
    threshold,
    frame,
    livenessFrames,
    challengeType,
  });
  return data;
}

async function checkAiHealth() {
  const { data } = await aiClient.get('/health');
  return data;
}

module.exports = {
  detectFace,
  enrollFaceFrames,
  getLivenessChallenge,
  verifyOneToOne,
  checkAiHealth,
};
