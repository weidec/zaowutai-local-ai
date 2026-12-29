# GitHub 上的 AI 工具与配套项目

**66 个仓库，7 个方向。** 数据来自 GitHub REST API，快照时间为 2026-12-27 16:32:36 至 16:40:19 UTC。各方向均按仓库 Star 数从高到低排列。

## 先看哪几个项目

下面每行选一个与具体任务贴近的项目。点击项目名可查看原仓库。表中星标表示关注度，不代表效果、维护质量或可商用程度。

| 方向 | 收录数 | 从哪个项目开始 | Star | 适合解决的问题 |
| --- | ---: | --- | ---: | --- |
| 内容创作 | 9 | [stanford-oval/storm](https://github.com/stanford-oval/storm) | 32,098 | 怎样让文章中的论点能追溯到原始资料？ |
| 营销运营 | 8 | [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) | 68,796 | 如何按任务拆分定位、写稿和效果分析？ |
| 广告与实验 | 6 | [growthbook/growthbook](https://github.com/growthbook/growthbook) | 8,760 | 如何设计实验，避免把自然波动误当成创意效果？ |
| 短视频 | 18 | [harry0703/MoneyPrinterTurbo](https://github.com/harry0703/MoneyPrinterTurbo) | 151,040 | 怎样把主题、脚本、素材和字幕接成一条制作流程？ |
| Agent 智能体 | 17 | [anthropics/skills](https://github.com/anthropics/skills) | 212,744 | 怎样把重复任务写成可复用、可验证的技能？ |
| 游戏开发 | 3 | [CoplayDev/unity-mcp](https://github.com/CoplayDev/unity-mcp) | 17,065 | 如何让助手使用引擎里的场景和资源？ |
| 3D 建模 | 5 | [VAST-AI-Research/TripoSR](https://github.com/VAST-AI-Research/TripoSR) | 7,824 | 怎样从一张参考图得到三维物体？ |

## 范围与使用限制

- **样本范围**　先按仓库名查询 44 个已知项目，再对 “AI copywriting”、“social media AI scheduling”、“AI ads generator”、“AI short video” 四个检索词分别获取按星标降序排列的前 12 条结果，排除已归档项目和派生仓库。保留搜索结果中至少 1,000 星的项目，另选公众号创作和广告生成各一个低星垂直案例。按完整仓库名去重后新增 22 个。结果只覆盖这些样本，无法代表全站排名。
- **项目类型**　每个仓库只归入一个主要使用场景。相邻工具和资料包括通用自动化、实验分析、格式规范及资源索引，部分项目本身不生成 AI 内容。游戏与 3D 主要来自首批定向查询，专业项目的星标规模与通用平台差异较大。
- **归档状态**　首批项目中 microsoft/autogen、FlowiseAI/Flowise 在快照时已归档，保留作历史参考。其余项目的非归档状态也不能证明仍在持续维护。
- **许可证**　表中按 GitHub 返回的许可证标识原样列示。“NOASSERTION”表示接口未能给出明确的标准许可证标识，“未标注”表示该字段缺失。公开可见不等于允许任意复制或商用。引入前应逐项核对目标版本的代码、子目录、模型权重与素材条款。
- **解读方式**　项目简介依据仓库描述整理，应用建议为本次分析。这里没有对每个项目逐一安装、跑分或审计。下文提到的本地工具可以独立使用，仓库链接供进一步研究。

数据接口可参阅 [GitHub 仓库详情](https://docs.github.com/en/rest/repos/repos#get-a-repository) 与 [GitHub 仓库搜索](https://docs.github.com/en/rest/search/search#search-repositories)。每个仓库的采集时间取自响应的 Date 字段，下表均为 2026-12-27 UTC。

## 内容创作（9）

先把素材做成可回查的摘编，再决定写什么。用「长文摘编」保留原句和行号，将读者问题放进「选题日历」，发布前用「文稿校对」找出长句与重复。若要补齐研究环节，可先看 STORM 怎样组织带引用的报告。

| 仓库 | Star | 项目用途与借鉴点 | 许可证标识 | 采集时间 UTC |
| --- | ---: | --- | --- | --- |
| [AUTOMATIC1111/stable-diffusion-webui](https://github.com/AUTOMATIC1111/stable-diffusion-webui) | 165,532 | Stable Diffusion 图像生成界面。为同一篇文章制作多版配图时，可逐次记录提示词和参数。 | AGPL-3.0 | 16:34:03 |
| [open-webui/open-webui](https://github.com/open-webui/open-webui) | 162,239 | 对话式 AI 界面，支持不同模型服务。可用同一份简报对比各模型的文稿。 | NOASSERTION | 16:34:03 |
| [Comfy-Org/ComfyUI](https://github.com/Comfy-Org/ComfyUI) | 153,377 | 用节点组织图像生成流程。适合把反复使用的构图、风格和输出尺寸做成可复用流程。 | GPL-3.0 | 16:34:03 |
| [Mintplex-Labs/anything-llm](https://github.com/Mintplex-Labs/anything-llm) | 69,689 | 偏重本地使用的 AI 助手。可借鉴按项目组织资料、限定每次写作参考范围的方式。 | MIT | 16:34:04 |
| [stanford-oval/storm](https://github.com/stanford-oval/storm) | 32,098 | 围绕主题整理知识并撰写带引用的报告。适合研究怎样让段落和依据一一对应。 | MIT | 16:34:04 |
| [assafelovic/gpt-researcher](https://github.com/assafelovic/gpt-researcher) | 31,364 | 面向多种资料的研究智能体。可将一个宽泛选题拆成能分别核实的子问题。 | Apache-2.0 | 16:34:04 |
| [miqdadbadjuber/anti-slop](https://github.com/miqdadbadjuber/anti-slop) | 11,948 | 用规则检查通用化的界面、文字和代码。可将模糊形容词、重复开头列入文稿校对清单。 | MIT | 16:40:13 |
| [mikiarlo3/ai-copywriter](https://github.com/mikiarlo3/ai-copywriter) | 1,213 | 面向营销内容的文案助手。可把读者、使用场景和语气分别设成输入项。 | MIT | 16:40:13 |
| [aiworkskills/wechat-article-skills](https://github.com/aiworkskills/wechat-article-skills) | 820 | 公众号运营技能集，涵盖选题、审稿和排版。可参考各阶段的交稿要求。 | Apache-2.0 | 16:40:13 |

## 营销运营（8）

活动开始前用「多渠道活动排期」安排任务，为各渠道生成不同的「UTM 批量链接」。拿到订单后，再用「RFM 客群分层」比较不同客户的复购情况。排期文件只写入日历，链接本身也不会采集点击数据。

| 仓库 | Star | 项目用途与借鉴点 | 许可证标识 | 采集时间 UTC |
| --- | ---: | --- | --- | --- |
| [n8n-io/n8n](https://github.com/n8n-io/n8n) | 215,724 | 相邻工具 · 通用自动化平台。可参考怎样把审核、排期、数据汇总拆成独立步骤。 | NOASSERTION | 16:32:36 |
| [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) | 68,796 | 覆盖文案、搜索优化、转化和分析的技能集。适合按任务挑选可单独验证的营销步骤。 | MIT | 16:40:13 |
| [gitroomhq/postiz-app](https://github.com/gitroomhq/postiz-app) | 44,615 | 社交媒体排程工具。可参考同一活动如何为各平台分别设置发布时间和文案。 | AGPL-3.0 | 16:33:18 |
| [zubair-trabzada/ai-marketing-claude](https://github.com/zubair-trabzada/ai-marketing-claude) | 3,075 | 用并行智能体处理营销诊断、邮件和内容日历。可参考如何汇总多种交付物。 | MIT | 16:40:13 |
| [trypostit/trypost](https://github.com/trypostit/trypost) | 1,759 | 支持 MCP 或 REST 接口的社媒排期工具。可借鉴区分草稿、排期与正式发布的做法。 | AGPL-3.0 | 16:40:15 |
| [SamurAIGPT/postiz-cheap](https://github.com/SamurAIGPT/postiz-cheap) | 1,486 | 集成 AI 写稿和内容日历的自托管排程应用。可将同一主题的多个渠道版本放到一张日历。 | MIT | 16:40:15 |
| [boringmarketer/boring-marketing-skills](https://github.com/boringmarketer/boring-marketing-skills) | 1,173 | 覆盖定位、网页、邮件与本地商家推广的技能集。可对照不同客群设计跟进内容。 | MIT | 16:40:13 |
| [LeoYeAI/openclaw-marketing-skills](https://github.com/LeoYeAI/openclaw-marketing-skills) | 1,066 | 面向 OpenClaw 的营销技能合集。可参考把推广任务拆成可单独调用的小步骤。 | NOASSERTION | 16:40:13 |

## 广告与实验（6）

用「广告文案组合」制作只改动一个变量的版本，再用「投放数据诊断」检查花费、转化成本和毛利。如果访客是随机且独立分组的，可用「A/B 实验评估」查看转化率差值及置信区间。媒体组合建模还需要跨期投入与结果数据。

| 仓库 | Star | 项目用途与借鉴点 | 许可证标识 | 采集时间 UTC |
| --- | ---: | --- | --- | --- |
| [PostHog/posthog](https://github.com/PostHog/posthog) | 41,802 | 相邻工具 · 产品分析和实验平台。适合梳理从广告落地到最终转化所需记录的事件。 | NOASSERTION | 16:34:08 |
| [growthbook/growthbook](https://github.com/growthbook/growthbook) | 8,760 | 相邻工具 · 功能开关与实验平台。可参考怎样固定分组规则和预先选定主要指标。 | NOASSERTION | 16:34:08 |
| [feichanggege/ecommerce-visual-copywriting-skill](https://github.com/feichanggege/ecommerce-visual-copywriting-skill) | 1,958 | 电商主图及详情页的视觉文案技能。适合在出图前核对产品卖点、证据和版位。 | MIT | 16:40:13 |
| [google/meridian](https://github.com/google/meridian) | 1,658 | 广告主使用的媒体组合建模框架。可借鉴按渠道、时间段整理花费和业务结果的方法。 | Apache-2.0 | 16:34:07 |
| [pymc-labs/pymc-marketing](https://github.com/pymc-labs/pymc-marketing) | 1,338 | 贝叶斯营销工具集，覆盖媒体组合和客户终身价值。可研究如何报告估计区间。 | Apache-2.0 | 16:34:07 |
| [IamRamgarhia/OpenAdKit-Open-Source-AI-Marketing-Tool](https://github.com/IamRamgarhia/OpenAdKit-Open-Source-AI-Marketing-Tool) | 72 | 多平台广告创意工具。可参考为不同广告位分别设置标题、正文和行动提示。 | MIT | 16:40:17 |

## 短视频（18）

有口播稿时，用「智能分镜表」安排镜头，再用「字幕断句与排时」导出 SRT。已有带时间码的字幕时，可直接用「SRT 校时与质检」。按文字估出的时间会与实录有差别，若需逐词对齐可重点看 WhisperX。

| 仓库 | Star | 项目用途与借鉴点 | 许可证标识 | 采集时间 UTC |
| --- | ---: | --- | --- | --- |
| [harry0703/MoneyPrinterTurbo](https://github.com/harry0703/MoneyPrinterTurbo) | 151,040 | 从主题或关键词制作短视频的自动化流程。可参考把脚本、画面和字幕拆成可替换的中间成果。 | MIT | 16:34:08 |
| [openai/whisper](https://github.com/openai/whisper) | 116,069 | 语音识别模型。适合研究如何先转写实录音频，再人工校对专有名词。 | MIT | 16:34:09 |
| [ATH-MaaS/Pixelle-Video](https://github.com/ATH-MaaS/Pixelle-Video) | 31,131 | 自动化短视频引擎。适合研究如何保留每个制作步骤的输出，减少整片重做。 | Apache-2.0 | 16:40:19 |
| [m-bain/whisperX](https://github.com/m-bain/whisperX) | 27,210 | 带逐词时间戳和说话人区分的语音识别工具。适合访谈字幕的对齐与复核。 | BSD-2-Clause | 16:34:10 |
| [HBAI-Ltd/Toonflow-app](https://github.com/HBAI-Ltd/Toonflow-app) | 25,371 | 整合剧本、分镜、角色与场景资产的短剧制作工具。可为重复出现的角色和场景分配固定编号。 | MIT | 16:40:19 |
| [QwenAudio/CosyVoice](https://github.com/QwenAudio/CosyVoice) | 25,004 | 多语种语音生成模型。可将口播稿按场景分段试读，再用实际配音时长校准镜头。 | Apache-2.0 | 16:34:10 |
| [jianchang512/pyvideotrans](https://github.com/jianchang512/pyvideotrans) | 20,236 | 视频翻译、配音和字幕合成工具。可参考怎样在换语言后重新检查每段字幕的长度。 | GPL-3.0 | 16:34:08 |
| [chatfire-AI/huobao-drama](https://github.com/chatfire-AI/huobao-drama) | 18,685 | 从创意到成片的短剧制作平台。可参考在剧本、分镜和成片之间设置人工检查点。 | NOASSERTION | 16:40:19 |
| [Wan-Video/Wan2.1](https://github.com/Wan-Video/Wan2.1) | 17,833 | 视频生成模型系列。可先用分镜表固定每个镜头的主体、动作与目标时长。 | Apache-2.0 | 16:34:09 |
| [HKUDS/ViMax](https://github.com/HKUDS/ViMax) | 13,747 | 由导演、编剧和制作等角色协作的视频生成系统。可参考分镜表需要向后续角色交付哪些信息。 | MIT | 16:34:09 |
| [RayVentura/ShortGPT](https://github.com/RayVentura/ShortGPT) | 8,297 | 面向短视频频道的实验性自动化框架。可参考如何复用栏目结构与片段节奏。 | MIT | 16:40:19 |
| [Forget-C/Jellyfish](https://github.com/Forget-C/Jellyfish) | 7,802 | 短剧工作台，覆盖剧本拆解、分镜与角色一致性。可在镜头表中单列造型和场景要求。 | Apache-2.0 | 16:40:19 |
| [ddean2009/MoneyPrinterPlus](https://github.com/ddean2009/MoneyPrinterPlus) | 7,485 | 支持批量短视频混剪及多种语音模型。可参考按素材、配音和成片版本分别管理文件。 | GPL-3.0 | 16:40:19 |
| [yi1108/printfilm](https://github.com/yi1108/printfilm) | 7,057 | 短视频营销与短剧创作平台。可对照商品演示和叙事短片对分镜的不同要求。 | MIT | 16:40:19 |
| [Anil-matcha/AI-Youtube-Shorts-Generator](https://github.com/Anil-matcha/AI-Youtube-Shorts-Generator) | 6,893 | 从长视频提取片段并裁成竖屏。可检查裁切后人物与字幕是否仍在可见区域。 | MIT | 16:40:19 |
| [YILS-LIN/short-video-factory](https://github.com/YILS-LIN/short-video-factory) | 6,558 | 面向商品和泛内容的桌面批量剪辑工具。适合参考同一脚本怎样匹配不同产品素材。 | AGPL-3.0 | 16:40:19 |
| [UnderleveledBuilder/awesome-short-drama-skills](https://github.com/UnderleveledBuilder/awesome-short-drama-skills) | 3,767 | 相邻资料 · 短剧与漫剧技能索引。适合按剧本、分镜和画面描述查找可独立使用的步骤。 | CC0-1.0 | 16:40:19 |
| [sarpstar/cinecode](https://github.com/sarpstar/cinecode) | 3,658 | 用代码生成视频画面的创作流程。可将镜头起止时间换算为逐帧安排。 | MIT | 16:40:19 |

## Agent 智能体（17）

先用「Skill 文件生成器」明确任务与交付物。「记忆去重与检索」保留适用记录，「上下文预算分配」给回答预留空间。「多智能体排程」检查依赖和角色冲突，再用「Harness 输出评测」复跑测试。排程给出计划，实际执行仍需相应运行环境。

| 仓库 | Star | 项目用途与借鉴点 | 许可证标识 | 采集时间 UTC |
| --- | ---: | --- | --- | --- |
| [openclaw/openclaw](https://github.com/openclaw/openclaw) | 396,913 | 跨平台智能助手。可参考把日常操作拆成有明确输入、结果和确认步骤的工具。 | MIT | 16:34:10 |
| [obra/superpowers](https://github.com/obra/superpowers) | 344,415 | 以技能组织软件开发流程。可参考将规划、实现和验证拆成可分别复用的技能。 | MIT | 16:34:12 |
| [anthropics/skills](https://github.com/anthropics/skills) | 212,744 | 公开的智能体技能示例。适合查看怎样写触发条件、所需材料和可检查的输出。 | 未标注 | 16:34:11 |
| [langgenius/dify](https://github.com/langgenius/dify) | 163,815 | 把模型、检索和外部工具组合成工作流。可参考怎样明确各步骤的数据来源和产出。 | NOASSERTION | 16:34:05 |
| [anthropics/claude-code](https://github.com/anthropics/claude-code) | 160,652 | 相邻工具 · 终端编程助手的公开仓库。可研究项目说明如何引导日常编码任务。 | 未标注 | 16:34:14 |
| [langflow-ai/langflow](https://github.com/langflow-ai/langflow) | 157,548 | 搭建与部署智能体工作的可视化平台。可用节点检查谁依赖上一步的哪些输出。 | MIT | 16:34:06 |
| [langchain-ai/langchain](https://github.com/langchain-ai/langchain) | 151,246 | 面向智能体开发的框架。可参考怎样为模型、外部工具与消息建立统一调用方式。 | MIT | 16:34:13 |
| [infiniflow/ragflow](https://github.com/infiniflow/ragflow) | 95,956 | 面向智能体的检索与上下文基础设施。可参考在资料进入上下文之前先筛选相关段落。 | Apache-2.0 | 16:34:06 |
| [mem0ai/mem0](https://github.com/mem0ai/mem0) | 71,039 | 为智能体提供跨会话记忆。可借鉴如何区分长期偏好、短期任务与过期事实。 | Apache-2.0 | 16:34:11 |
| [crewAIInc/crewAI](https://github.com/crewAIInc/crewAI) | 62,307 | 基于角色的多智能体协作框架。适合明确每个参与者的职责、输入和交接物。 | MIT | 16:34:12 |
| [microsoft/autogen](https://github.com/microsoft/autogen) **已归档** | 62,045 | 历史项目 · 多智能体编程框架。适合回顾角色间的消息传递和任务终止条件。 | CC-BY-4.0 | 16:34:12 |
| [FlowiseAI/Flowise](https://github.com/FlowiseAI/Flowise) **已归档** | 55,629 | 历史项目 · 可视化智能体搭建工具。可参考如何将常用模型与检索组件放入流程图。 | NOASSERTION | 16:34:06 |
| [langchain-ai/langgraph](https://github.com/langchain-ai/langgraph) | 46,864 | 用图描述有状态的智能体流程。可将任务依赖、分支和恢复位置画成执行图。 | MIT | 16:34:11 |
| [stanfordnlp/dspy](https://github.com/stanfordnlp/dspy) | 39,695 | 用程序描述语言模型任务。可先定义输入、输出和评分标准，再比较不同实现。 | MIT | 16:34:14 |
| [promptfoo/promptfoo](https://github.com/promptfoo/promptfoo) | 28,925 | 提示词、智能体与检索应用的评测工具。可用固定样本和断言对比不同版本的输出。 | MIT | 16:34:13 |
| [agentsmd/agents.md](https://github.com/agentsmd/agents.md) | 26,238 | 相邻规范 · 为编程智能体提供项目说明的文件格式。适合记录构建步骤、目录约定和测试命令。 | MIT | 16:34:14 |
| [google/adk-python](https://github.com/google/adk-python) | 22,851 | 从代码搭建、评测和部署智能体的 Python 工具包。适合把运行配置与测试样例一同维护。 | Apache-2.0 | 16:34:13 |

## 游戏开发（3）

先在「萤光归途 · 迷宫生成器」试玩关卡，验证目标是否清楚。再分别用「掉落概率模拟」和「角色升级曲线」推算奖励频率、成长耗时。需要搬到游戏引擎时，可查看下列接口如何传递场景和项目数据。

| 仓库 | Star | 项目用途与借鉴点 | 许可证标识 | 采集时间 UTC |
| --- | ---: | --- | --- | --- |
| [CoplayDev/unity-mcp](https://github.com/CoplayDev/unity-mcp) | 17,065 | 连接智能助手与 Unity 编辑器，可操作场景、脚本和资产。适合研究如何把关卡参数交给引擎。 | MIT | 16:34:16 |
| [htdt/godogen](https://github.com/htdt/godogen) | 7,944 | 面向游戏开发的智能体技能。适合将原型制作、运行与试玩反馈组织成小步骤。 | MIT | 16:34:16 |
| [Coding-Solo/godot-mcp](https://github.com/Coding-Solo/godot-mcp) | 7,388 | 连接 Godot 的 MCP 服务，支持运行项目和获取调试输出。可参考怎样复现一次试玩问题。 | MIT | 16:34:16 |

## 3D 建模（5）

用「低多边形地形」或「旋转花器建模」先生成可控的几何体，再用「OBJ 模型质检」找出边界和面朝向问题。单图重建可参考 TripoSR，编辑器连接可参考 Blender 社区插件。模型生成与几何检查需要分别验证。

| 仓库 | Star | 项目用途与借鉴点 | 许可证标识 | 采集时间 UTC |
| --- | ---: | --- | --- | --- |
| [ahujasid/mcp-for-blender](https://github.com/ahujasid/mcp-for-blender) | 41,843 | 连接智能助手与 Blender 的社区插件。可参考怎样把建模步骤转成可复用的编辑器操作。 | GPL-3.0 | 16:34:15 |
| [Tencent-Hunyuan/Hunyuan3D-2](https://github.com/Tencent-Hunyuan/Hunyuan3D-2) | 16,163 | 高分辨率 3D 资产生成模型。可研究生成之后怎样分别检查网格结构与外观。 | NOASSERTION | 16:34:15 |
| [microsoft/TRELLIS](https://github.com/microsoft/TRELLIS) | 14,716 | 研究结构化表示的 3D 生成项目。适合比较生成结果的外观和导出网格的可用性。 | MIT | 16:34:15 |
| [microsoft/TRELLIS.2](https://github.com/microsoft/TRELLIS.2) | 14,071 | 研究紧凑结构化表示的 3D 生成项目。可与上一代对照检查几何细节和资源开销。 | MIT | 16:34:16 |
| [VAST-AI-Research/TripoSR](https://github.com/VAST-AI-Research/TripoSR) | 7,824 | 从单张图片重建三维物体。可重点复核原图看不到的背面与底部。 | MIT | 16:34:17 |
