/**
 * 腾讯云口语评测结果格式化工具
 * 将原始JSON结果转换为学生和教师可读的文本格式
 */

/**
 * 将腾讯云口语评测原始结果格式化为可读文本
 * @param rawResult - 原始评测结果JSON
 * @returns 格式化后的详细文本
 */
export function formatEvaluationResult(rawResult: any): string {
  if (!rawResult) return '暂无评测结果';
  
  try {
    // ⭐ 腾讯云实时评测返回格式：{ code, result: { PronAccuracy, ... }, final }
    const data = rawResult.result || rawResult.Response || rawResult;
    
    // ⭐ 提取所有官方字段
    const suggestedScore = data.SuggestedScore ?? 0;
    let pronAccuracy = data.PronAccuracy ?? 0;
    let pronFluency = data.PronFluency ?? 0;
    let pronCompletion = data.PronCompletion ?? 0;
    const wordList = data.Words ?? data.WordList ?? data.words ?? [];
    
    // ⭐ 处理 -1 值（未完成评测）
    if (pronAccuracy === -1) pronAccuracy = 0;
    if (pronFluency === -1) pronFluency = 0;
    
    // ⭐ 0分或-1分异常检测
    if (pronAccuracy <= 0 && pronFluency <= 0 && pronCompletion <= 0) {
      console.error('❌ 评测结果异常（无有效分数）');
      console.error('📊 原始数据:', JSON.stringify(rawResult, null, 2));
      console.error('📊 数据结构:', {
        hasResult: !!rawResult.result,
        hasResponse: !!rawResult.Response,
        final: rawResult.final,
        topLevelKeys: Object.keys(rawResult),
        dataKeys: Object.keys(data),
      });
      
      // 检查是否为实时评测中间结果
      if (rawResult.final === 0) {
        return `⏳ 评测尚未完成\n\n这是实时评测的中间结果，请等待评测完成后再提交。`;
      }
      
      return `⚠️ 评测数据异常（无有效分数）\n\n可能原因：\n1. 录音质量问题（噪音过大、音量过小）\n2. 参考文本与实际朗读不匹配\n3. 麦克风权限未授予\n4. 评测未完成就停止录音\n\n建议：重新录制并确保完整朗读参考文本`;
    }
    
    // ⭐ 构建格式化文本（显示所有官方字段）
    let formatted = `📊 口语评测结果\n\n`;
    formatted += `━━━━━━━━━━━━━━━━━━\n`;
    formatted += `💯 建议评分：${suggestedScore.toFixed(1)}分\n`;
    formatted += `🎯 发音准确度：${pronAccuracy.toFixed(1)}分\n`;
    formatted += `🗣️ 流利度：${pronFluency.toFixed(1)}分\n`;
    formatted += `📝 完整度：${pronCompletion.toFixed(1)}%\n`;
    formatted += `━━━━━━━━━━━━━━━━━━\n\n`;
    
    // ⭐ 逐词分析（显示所有官方字段）
    if (wordList && wordList.length > 0) {
      formatted += `📝 逐词分析：\n\n`;
      
      // 统计评测情况
      let readCount = 0;
      let unreadCount = 0;
      
      wordList.forEach((word: any, index: number) => {
        const wordText = word.Word ?? word.word ?? '未知';
        let wordAccuracy = word.PronAccuracy ?? word.pronAccuracy ?? 0;
        let wordFluency = word.PronFluency ?? word.pronFluency ?? 0;
        const matchTag = word.MatchTag ?? word.matchTag ?? 0;
        const phoneInfos = word.PhoneInfos ?? word.phoneInfos ?? [];
        
        // ⭐ 处理未朗读的单词（MatchTag 说明）
        // MatchTag = 0: 匹配成功
        // MatchTag = 3: 未匹配（学生未读）
        if (wordAccuracy === -1 || matchTag === 3) {
          unreadCount++;
          formatted += `${index + 1}. "${wordText}"\n`;
          formatted += `   状态：❌ 未朗读\n`;
          formatted += `   MatchTag：${matchTag}\n`;
          formatted += `   提示：请在录音时完整朗读所有单词\n\n`;
          return;
        }
        
        readCount++;
        
        // ⭐ 显示单词级别的所有字段
        formatted += `${index + 1}. "${wordText}"\n`;
        formatted += `   发音准确度：${wordAccuracy.toFixed(1)}分\n`;
        formatted += `   发音流利度：${wordFluency.toFixed(1)}分\n`;
        formatted += `   匹配状态：${getMatchTagDesc(matchTag)}\n`;
        
        // ⭐ 显示音素级别的详细信息（如果有）
        if (phoneInfos && phoneInfos.length > 0) {
          formatted += `   音素详情：\n`;
          phoneInfos.forEach((phone: any) => {
            const phoneName = phone.Phone ?? phone.phone ?? '?';
            const phoneAccuracy = phone.PronAccuracy ?? phone.pronAccuracy ?? 0;
            const phoneMatchTag = phone.MatchTag ?? phone.matchTag ?? 0;
            const phoneStress = phone.Stress ?? phone.stress ?? false;
            
            formatted += `      [${phoneName}] `;
            formatted += `精准度: ${phoneAccuracy.toFixed(1)}`;
            formatted += `, 匹配: ${getMatchTagDesc(phoneMatchTag)}`;
            if (phoneStress) formatted += `, 重音`;
            formatted += `\n`;
          });
        } else {
          formatted += `   音素详情：无数据\n`;
        }
        
        // ⭐ 根据分数给出建议
        if (wordAccuracy < 80 && wordAccuracy > 0) {
          if (wordAccuracy < 60) {
            formatted += `   💡 建议：发音存在较大问题，建议多次跟读练习\n`;
          } else if (wordAccuracy < 70) {
            formatted += `   💡 建议：注意发音的清晰度和准确性\n`;
          } else {
            formatted += `   💡 建议：略微调整发音细节即可\n`;
          }
        } else if (wordAccuracy >= 80) {
          formatted += `   ✅ 发音优秀，继续保持！\n`;
        }
        
        formatted += `\n`;
      });
      
      // ⭐ 朗读完整度统计
      if (unreadCount > 0) {
        formatted += `━━━━━━━━━━━━━━━━━━\n`;
        formatted += `⚠️ 朗读完整度：${readCount}/${wordList.length} 个单词已朗读\n`;
        formatted += `💡 建议：下次录音请完整朗读所有单词\n`;
      }
    } else {
      formatted += `📝 未获取到详细的逐词分析数据\n`;
    }
    
    return formatted;
  } catch (error) {
    console.error('❌ 格式化评测结果失败:', error);
    return '评测结果格式化失败，请联系管理员';
  }
}

/**
 * 根据发音准确度获取综合评价
 */
function getOverallRating(score: number): string {
  if (score >= 90) return '优秀 ⭐⭐⭐⭐⭐';
  if (score >= 80) return '良好 ⭐⭐⭐⭐';
  if (score >= 70) return '中等 ⭐⭐⭐';
  if (score >= 60) return '及格 ⭐⭐';
  return '需加强 ⭐';
}

/**
 * 根据单词发音准确度获取状态标签
 */
function getWordStatus(score: number): string {
  if (score >= 80) return '✅ 优秀';
  if (score >= 60) return '⚠️ 需改进';
  return '❌ 较差';
}

/**
 * ⭐ 新增：解释 MatchTag 字段的含义
 */
function getMatchTagDesc(matchTag: number): string {
  switch (matchTag) {
    case 0: return '匹配成功';
    case 1: return '新增（实际多读）';
    case 2: return '缺少（实际漏读）';
    case 3: return '未匹配（未朗读）';
    case 4: return '重复';
    default: return `未知(${matchTag})`;
  }
}

/**
 * 验证评测结果是否有效
 */
export function isValidEvaluationResult(result: any): boolean {
  if (!result || typeof result !== 'object') return false;
  
  // 检查是否包含核心字段
  const hasAccuracy = typeof result.PronAccuracy === 'number' || typeof result.pronAccuracy === 'number';
  const hasFluency = typeof result.PronFluency === 'number' || typeof result.pronFluency === 'number';
  
  return hasAccuracy || hasFluency;
}
