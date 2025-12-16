/**
 * 异步评测云函数
 * 
 * 功能：监听 submissions 集合的新增记录，自动触发口语评测
 * 触发方式：
 *   1. 手动调用：前端提交后主动调用此函数
 *   2. 数据库触发器（推荐）：当 submissions 表有新记录时自动触发
 * 
 * 工作流程：
 *   1. 接收提交记录ID
 *   2. 从数据库读取录音文件和任务文本
 *   3. 调用腾讯云 SOE 评测服务
 *   4. 将评测结果写回数据库
 */

const tencentcloud = require("tencentcloud-sdk-nodejs");
const SoeClient = tencentcloud.soe.v20180724.Client;

exports.main = async (event, context) => {
  console.log("🤖 异步评测云函数启动");
  console.log("📥 接收参数:", event);

  const { submissionId } = event;

  if (!submissionId) {
    console.error("❌ 缺少必要参数: submissionId");
    return {
      success: false,
      error: "缺少提交记录ID",
    };
  }

  // 1. 从环境变量获取腾讯云密钥
  const { TENCENT_CLOUD_SECRET_ID, TENCENT_CLOUD_SECRET_KEY } = process.env;
  
  if (!TENCENT_CLOUD_SECRET_ID || !TENCENT_CLOUD_SECRET_KEY) {
    console.error("❌ 缺少腾讯云密钥配置");
    return {
      success: false,
      error: "缺少腾讯云密钥，请在云函数环境变量中配置",
    };
  }

  try {
    // 2. 从数据库获取提交记录
    console.log("📖 正在读取提交记录:", submissionId);
    const db = cloud.database();
    const submission = await db.collection('submissions').doc(submissionId).get();

    if (!submission.data || submission.data.length === 0) {
      console.error("❌ 提交记录不存在:", submissionId);
      return {
        success: false,
        error: "提交记录不存在",
      };
    }

    const record = submission.data[0];
    console.log("✅ 提交记录读取成功");
    console.log("📝 任务内容:", record.taskContent);
    console.log("🎵 音频数据长度:", record.audioBase64?.length || 0);

    // 检查必要字段
    if (!record.audioBase64 || !record.taskContent) {
      console.error("❌ 提交记录缺少音频或任务内容");
      
      // 标记为评测失败
      await db.collection('submissions').doc(submissionId).update({
        data: {
          evaluationStatus: 'failed',
          evaluationError: '缺少音频或任务内容',
        }
      });
      
      return {
        success: false,
        error: "提交记录缺少音频或任务内容",
      };
    }

    // 3. 更新评测状态为"评测中"
    console.log("⏳ 标记评测状态为 evaluating...");
    await db.collection('submissions').doc(submissionId).update({
      data: {
        evaluationStatus: 'evaluating',
        evaluationStartedAt: new Date().toISOString(),
      }
    });

    // 4. 调用腾讯云 SOE 评测服务
    console.log("🌐 准备调用腾讯云 SOE 评测...");
    
    const clientConfig = {
      credential: {
        secretId: TENCENT_CLOUD_SECRET_ID,
        secretKey: TENCENT_CLOUD_SECRET_KEY,
      },
      region: "ap-guangzhou",
      profile: {
        httpProfile: {
          endpoint: "soe.tencentcloudapi.com",
          timeout: 120,
        },
      },
    };

    const params = {
      SeqId: 1,
      IsEnd: 1,
      VoiceFileType: 3, // WAV格式
      VoiceEncodeType: 1,
      UserVoiceData: record.audioBase64,
      SessionId: `session_${submissionId}_${Date.now()}`,
      RefText: record.taskContent,
      WorkMode: 1,
      EvalMode: 2, // 句子评测
      ScoreCoeff: 3.0, // 中等严格度
      SoeAppId: "1387667086",
      StorageMode: 0,
      SentenceInfoEnabled: 1,
      ServerType: 0,
      TextMode: 0,
    };

    console.log("📤 调用 SOE API...");
    const client = new SoeClient(clientConfig);
    const response = await client.TransmitOralProcessWithInit(params);
    
    console.log("✅ SOE 评测完成");
    console.log("📊 评测结果:", JSON.stringify(response, null, 2));

    // 5. 解析评测结果
    const { PronAccuracy, PronFluency, PronCompletion } = response;
    
    const aiScore = {
      accuracy: PronAccuracy || 0,
      fluency: PronFluency || 0,
      completeness: PronCompletion || 0,
    };

    // 生成AI反馈建议
    let aiFeedback = '';
    const avgScore = (aiScore.accuracy + aiScore.fluency + aiScore.completeness) / 3;
    
    if (avgScore >= 90) {
      aiFeedback = '🌟 发音优秀！准确度和流利度都很高，继续保持！';
    } else if (avgScore >= 80) {
      aiFeedback = '👍 发音良好！可以尝试提升语速和连贯性。';
    } else if (avgScore >= 70) {
      aiFeedback = '💡 还需努力！建议多听多读，注意单词发音准确性。';
    } else {
      aiFeedback = '⚠️ 需要加强练习！建议跟读标准音频，逐字逐句纠正发音。';
    }

    console.log("📈 评分:", aiScore);
    console.log("💬 AI反馈:", aiFeedback);

    // 6. 将评测结果写回数据库
    console.log("💾 保存评测结果到数据库...");
    await db.collection('submissions').doc(submissionId).update({
      data: {
        aiScore,
        aiFeedback,
        evaluationStatus: 'completed',
        evaluationCompletedAt: new Date().toISOString(),
        evaluationRawResult: response, // 保存完整的评测结果（可选）
      }
    });

    console.log("✅ 异步评测流程完成");
    
    return {
      success: true,
      submissionId,
      aiScore,
      aiFeedback,
      message: "评测成功",
    };

  } catch (error) {
    console.error("❌ 异步评测失败:", error);
    
    // 更新数据库标记为失败
    try {
      const db = cloud.database();
      await db.collection('submissions').doc(submissionId).update({
        data: {
          evaluationStatus: 'failed',
          evaluationError: error.message || error.toString(),
          evaluationFailedAt: new Date().toISOString(),
        }
      });
    } catch (updateError) {
      console.error("❌ 更新失败状态时出错:", updateError);
    }

    return {
      success: false,
      error: error.message || "评测失败",
      errorDetail: error.toString(),
    };
  }
};
