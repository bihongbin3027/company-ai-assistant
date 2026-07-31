/**
 * Tool: query_company_policy
 * 接收 keyword, 返回匹配的公司制度文本。
 *
 * 生产实现: 接 RAG / 向量库 / 全文检索。
 * 当前为 Mock: 关键词字典匹配, 命中后返回预置段落。
 */
import { z } from 'zod';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';

export const QueryCompanyPolicyInputSchema = z.object({
  keyword: z.string().min(1).describe('要查询的制度关键词, 如 "年假" / "报销" / "远程办公"'),
});

export const queryCompanyPolicyDefinition: Tool = {
  name: 'query_company_policy',
  description:
    '查询公司规章制度, 适用于年假、报销、考勤、远程办公、晋升等政策类问题。',
  inputSchema: {
    type: 'object',
    properties: {
      keyword: {
        type: 'string',
        description: '制度关键词',
      },
    },
    required: ['keyword'],
  },
};

// Mock 政策库 - 真实接入 RAG 时换成 retriever.search(keyword)
const POLICY_DB: Array<{ keywords: string[]; title: string; content: string }> = [
  {
    keywords: ['年假', '休假', '假期'],
    title: '年假制度',
    content:
      '员工入职满 1 年可享受 5 天年假, 满 3 年 7 天, 满 5 年 10 天, 满 10 年 15 天。' +
      '年假须在自然年内使用, 最多结转 5 天到次年 3 月底。',
  },
  {
    keywords: ['报销', '费用', '发票'],
    title: '费用报销制度',
    content:
      '差旅、餐饮、办公采购均可报销, 单次 500 元以内由部门负责人审批, 500 元以上需财务审批。' +
      '发票需在 30 个工作日内提交, 凭证含发票 + 报销单 + 付款记录。',
  },
  {
    keywords: ['远程', '居家', '在家办公'],
    title: '远程办公制度',
    content:
      '员工每周最多 2 天远程办公, 需提前 1 天在 OA 申请, 直属上级审批。' +
      '远程日须保持企业微信在线, 响应延迟不超过 30 分钟。',
  },
  {
    keywords: ['晋升', '晋级', '调薪'],
    title: '晋升调薪制度',
    content:
      '每年 4 月、10 月各一次晋升窗口, 由部门提名, 委员会评审。' +
      '晋升需在当前职级任职满 18 个月, 绩效连续 2 个 H1。',
  },
];

export async function queryCompanyPolicyHandler(
  args: Record<string, unknown>,
): Promise<{ content: Array<{ type: 'text'; text: string }>; isError?: boolean }> {
  const parsed = QueryCompanyPolicyInputSchema.safeParse(args);
  if (!parsed.success) {
    return {
      isError: true,
      content: [
        {
          type: 'text',
          text: `参数校验失败: ${parsed.error.issues.map((i) => i.message).join('; ')}`,
        },
      ],
    };
  }

  const { keyword } = parsed.data;
  const hits = POLICY_DB.filter((p) =>
    p.keywords.some((k) => keyword.includes(k) || k.includes(keyword)),
  );

  if (hits.length === 0) {
    return {
      content: [
        {
          type: 'text',
          text: `未匹配到与 "${keyword}" 相关的公司制度, 请换个关键词。`,
        },
      ],
    };
  }

  const text = hits
    .map((h) => `【${h.title}】\n${h.content}`)
    .join('\n\n');

  return {
    content: [{ type: 'text', text }],
  };
}
