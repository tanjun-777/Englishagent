// ⭐ 改用 HTTP API 直接调用（SDK的Models导出有问题）
const tencentcloud = require("tencentcloud-sdk-nodejs-soe");

// 从环境变量读取密钥
const TENCENT_CLOUD_SECRET_ID = process.env.TENCENT_CLOUD_SECRET_ID;
const TENCENT_CLOUD_SECRET_KEY = process.env.TENCENT_CLOUD_SECRET_KEY;

exports.main = async (event, context) => {
  console.log("⭐ 云函数开始执行");
  console.log("📦 收到的event:", JSON.stringify(event, null, 2));

  // 检查密钥配置
  if (!TENCENT_CLOUD_SECRET_ID || !TENCENT_CLOUD_SECRET_KEY) {
    console.error("❌ 缺少密钥配置: TENCENT_CLOUD_SECRET_ID 或 TENCENT_CLOUD_SECRET_KEY 未设置");
    return {
      code: -1,
      message: "服务器配置错误：缺少腾讯云API密钥",
    };
  }
  console.log("✅ 密钥配置检查通过");

  const clientConfig = {
    credential: {
      secretId: TENCENT_CLOUD_SECRET_ID,
      secretKey: TENCENT_CLOUD_SECRET_KEY,
    },
    region: "ap-guangzhou",
    profile: {
      httpProfile: {
        endpoint: "soe.tencentcloudapi.com",
        timeout: 300,
      },
    },
  };

  try {
    const { speechData, refText } = event;

    if (!speechData || !refText) {
      console.error("❌ 缺少必要参数");
      return {
        code: -1,
        message: "缺少必要参数",
      };
    }

    console.log("📝 评测文本:", refText);
    console.log("🎵 原始音频数据长度:", speechData.length);

    // 处理可能的 DataURL 前缀
    const rawSpeechData =
      typeof speechData === "string" && speechData.includes(",")
        ? speechData.split(",")[1]
        : speechData;

    console.log("🎵 纯 Base64 音频长度:", rawSpeechData.length);

    // 创建客户端
    const client = new SoeClient(clientConfig);
    console.log("🔗 客户端创建成功");

    // ⭐ 使用全量 SDK 的 Models
    const req = new models.TransmitOralProcessWithInitRequest();
    
    req.SessionId = "session_" + Date.now();
    req.RefText = refText;
    req.WorkMode = 1; // 一次性评测（非流式）
    req.EvalMode = 2; // ✅ 段落模式（0=单词 1=句子 2=段落）
    req.ScoreCoeff = 3.5; // ✅ 评分系数（1.0=儿童 4.0=成人严格）
    req.VoiceFileType = 2; // ✅ WAV格式（1=PCM 2=WAV 3=MP3）
    req.VoiceEncodeType = 1; // Base64编码
    req.UserVoiceData = rawSpeechData;
    req.SeqId = 1;
    req.IsEnd = 1; // 一次性上传完毕
    req.ServerType = 0; // ✅ 英文评测（0=英文 1=中文）
    req.SentenceInfoEnabled = 1; // 返回断句详情

    console.log("📤 准备调用腾讯云SOE API...");
    console.log("🔧 请求参数:", {
      SessionId: req.SessionId,
      RefText: req.RefText,
      WorkMode: req.WorkMode,
      EvalMode: req.EvalMode + " (2=段落模式)",
      VoiceFileType: req.VoiceFileType + " (2=WAV)",
      ServerType: req.ServerType + " (0=英文)",
      ScoreCoeff: req.ScoreCoeff,
      audioLength: rawSpeechData.length,
    });

    const response = await client.TransmitOralProcessWithInit(req);

    console.log("✅ API调用成功");
    console.log("📊 评测结果:", JSON.stringify(response, null, 2));

    return {
      code: 0,
      data: response,
    };
  } catch (err) {
    console.error("❌ 评测失败:", err);
    console.error("错误详情:", {
      message: err.message,
      code: err.code,
      requestId: err.requestId,
    });

    return {
      code: -1,
      message: err.message || "评测失败",
      error: {
        message: err.message,
        code: err.code,
        requestId: err.requestId,
      },
    };
  }
};
