/** AI 从自然语言日志中提取的结构化数据 */
export interface AIExtractedLog {
  // 情绪
  mood?: {
    score: 1 | 2 | 3 | 4 | 5;
    emotions: string[];       // 检测到的情绪词：开心、焦虑、平静…
    summary: string;          // AI 一句话总结情绪
  };

  // 运动
  exercise?: {
    type: string;             // 跑步、游泳、散步…
    duration?: number;        // 分钟
    intensity: 'low' | 'medium' | 'high';
    detail: string;           // 原文描述
  };

  // 饮食
  diet?: {
    meals: string[];          // 吃了什么
    water?: number;           // 杯数
    caffeine: boolean;
    alcohol: boolean;
    detail: string;
  };

  // 睡眠相关感受（不覆盖睡眠记录，仅作备注）
  sleepNote?: string;

  // 健康事件（如头痛、不舒服等）
  healthEvents?: string[];

  // AI 提炼的今日关键词
  tags: string[];

  // AI 对这条日志的整体总结
  summary: string;

  // 原始转写文本
  rawText: string;

  // 置信度 0-1
  confidence: number;
}

export interface AIConfig {
  apiKey: string;
  model: string;
  baseUrl: string;
}
