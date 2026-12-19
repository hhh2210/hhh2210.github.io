---
layout: post
title: "The Great RL-LLM Reasoning Debate: Focusing vs Expansion"
description: "RL 究竟是在拓展 LLM 的推理边界，还是只提升了采样效率？梳理 2025 年 RLVR 的聚焦与能力激活之争：pass@k 交叉、ProRL、CoT-Pass@K、小模型悖论与 R1-Zero。"
lang: zh-CN
permalink: /rl-reasoning-debate/
published: true
---

> 本文首发于[知乎](https://zhuanlan.zhihu.com/p/1958964632929699443)（2025-10-11），这里是原文搬运。

标题是 sonnet4.5 给我想的，感觉非常不错就留下来了。

也让 sonnet写了一个英文版本的在这里 (但还没想好该怎么宣传) :   
[https://rl-larryahao.notion.site/](https://rl-larryahao.notion.site/)

Keywords: RL, LLM, Reasoning

## Intro:

R1背后的强化学习引发了一个非常有争议的辩论：强化学习究竟是真正拓展了基础模型之外的推理能力，还是仅仅优化了采样效率？

截至 2025 年 10 月（作者一时兴起开始调研时），该领域仍存在严重分歧，双方观点都有令人信服的证据支持，短期内难以达成明确共识。这场辩论对what machine "reasoning" actually means 非常重要。

若强化学习仅提升采样效率——即"聚焦"假说——则训练范式应优先关注基础模型质量与知识蒸馏。若强化学习确实能激活或拓展推理边界——即"能力激活"假说——那么长期强化学习训练将成为通向更强大人工智能系统的关键路径。学术界在广泛探索后仍未能彻底解决这一问题，暴露出我们对neural network learning dynamics及 the nature of Reasoning的理解存在根本性空白。

## Two theories

这场辩论在2025年春天达到白热化,两篇里程碑式的论文呈现了相互矛盾的证据。清华大学 Yang Yue 及其同事发表了《强化学习真的能激励大语言模型超越基座模型的推理能力吗?》[^1],提出系统性证据表明RLVR(可验证奖励的强化学习)方法无法拓展实际推理能力。他们的关键创新是使用大k值(128-256个样本)的pass@k来评估模型,结果发现了一个惊人的模式:**经过强化学习训练的模型在pass@1时始终优于基座模型,但在pass@256时却被基座模型反超**。在使用Qwen2.5-32B模型的高难度Minerva基准测试中,基座模型在pass@128时的得分比强化学习模型高出约9个百分点。

这种"交叉模式"在所有测试的基准(GSM8K、MATH500、Minerva、AIME24、AMC23、Olympiad)、所有模型家族(Qwen2.5-7B/14B/32B、LLaMA-3.1-8B)以及所有六种评估的强化学习算法(PPO、GRPO、REINFORCE++、RLOO、ReMax、DAPO)中都普遍出现。研究人员对高难度问题进行了思维链推理的人工验证,发现在AIME24上6个问题中有5个、在GSM8K上25个问题中有24个都在基座模型的输出中包含有效推理路径。他们的困惑度分析显示,强化学习生成的响应在基座模型的分布下具有高似然性,表明这些解决方案一直都是可访问的。证据指向一个一致的结论:**强化学习将模型偏向已经存在于基座模型中的高奖励轨迹,以牺牲输出多样性为代价提高了采样效率**。

一个月后,NVIDIA研究团队由刘明杰领导发表了《ProRL:延长强化学习训练拓展大语言模型推理边界》[^2],直接挑战了这些结论。他们的方法是将强化学习训练延长到2000+步,而不是典型的100-500步,产生了截然不同的结果。1.5B的R1-Distill-Qwen-1.5B模型（Nemotron-Research-Reasoning-Qwen-1.5B）在多个基准测试中达到或超过了DeepSeek-R1-Distill-Qwen-7B 的性能，是 1.5B reasoning model的 SOTA。

最有说服力的是,ProRL识别出了**"zero-to-hero"的 OOD(out of distribution)任务,在这些任务上基座模型无论如何采样都达不到任何成功(pass@128 = 0%),而强化学习训练的模型却达到了近乎完美的准确率**。他们的创造性指数分析——测量与预训练数据的n-gram重叠——显示强化学习模型生成的解决方案重叠度降低,表明是新颖的推理模式而不是记忆。

<figure class="film">
  <canvas data-film="pass-at-k" width="1280" height="720" role="img" aria-label="动画：60 道题上的 pass@k。第一批题里，RL 后的模型在 k 小时领先，k 变大后被基座反超；第二批题里，基座采样多少次都是零。"></canvas>
  <figcaption>两种说法为什么都能拿出证据。这是概率模型的示意，题目难度是编的，不是论文数据。 <button type="button" data-film-toggle hidden>暂停</button></figcaption>
</figure>

## The battle over metrics:

无法解决这场辩论的部分原因在于对测量方法的根本性分歧。辩论核心的pass@k指标评估k个采样输出中是否至少有一个是正确的,揭示了模型能解决什么问题的边界。Yue 的团队认为这个指标恰当地捕捉了能力边界——如果基座模型可以在256次尝试内解决一个问题,那么这种能力就存在于模型中。强化学习的价值仅仅是让正确解决方案在第一次尝试时更有可能出现。

然而,温旭萌及其同事[^3]反驳说,传统的pass@k存在根本性缺陷,因为它给予最终答案正确的解答以信用,即使推理路径无效——本质上是幸运的猜测。他们提出了**CoT-Pass@K**(思维链Pass@K),要求推理和答案Both Be Right。在这个指标下,RLVR模型在所有k值上都保持优势,表明真正的推理改进而不仅仅是答案优化。当他们使用自动化的思维链验证器评估DAPO-Qwen-32B与Qwen2.5-32B-Base时,强化学习模型显示出改进的正确推理,并且在采样尝试中平滑地泛化。

这种方法论分歧反映了关于什么构成推理的更深层次问题。如果一个模型可以在256次尝试内产生正确答案但通常不会,它是否"知道"某件事?通过无效逻辑产生正确答案的推理,是否不如通过有效逻辑偶尔产生正确答案的推理有价值?学术界甚至在这些基础问题上都缺乏共识。

ProRL的方法引入了额外的变量:训练持续时间、任务多样性和KL散度控制。他们的**2000+训练步数**相比标准协议的100-500步,可能解释了不同的结果。研究涵盖了五个领域的136K问题(数学、代码、STEM、逻辑谜题、指令遵循),而大多数先前工作仅关注数学推理。参考策略重置——在验证停滞时进行**hard-reset** ——使得持续探索成为可能,这是较短训练无法实现的。这些方法论差异使得直接比较变得困难,也留下了ProRL的成功究竟代表真正的范式转变还是仅仅是对相同底层动力学的更好工程化这一开放性问题。

## 参数量悖论

不同观点间的一个一致发现是,**较小的模型似乎从强化学习训练中获益更多**,尽管其机制仍有争议。

- ProRL的15亿模型匹配70亿性能,
- 单样本RLVR使Qwen2.5-Math-1.5B在MATH500上从36.0%提升到73.6%(一个 sample的性能=1.2k 个 samples 的性能)
- DeepScaleR在AIME24上以仅42美元的计算预算和7000个样本就超过了OpenAI o1-preview的性能,这些都指向0.5B-3B参数范围内显著的效率提升。

理论在解释上存在分歧。Yue 的团队发现基座模型能力与强化学习改进之间存在负相关——基座模型起点越弱,强化学习帮助越大。他们将此解释为强化学习填补明显空白但无法超越基座模型基本能力上限的证据。

ProRL的研究人员将同样的模式视为**强化学习探索并填充真正新的解空间区域**的证据,较小模型受益更多是因为它们有更多扩展空间,而且没有那么多"知识包袱"约束探索。

计算角度增加了另一个维度。侯等人的研究《RLHF能扩展吗?》[^4]训练了20多个从9B到200B参数的模型,发现**在固定奖励模型的情况下,较大的策略模型从RLHF中获益较少**。RLHF的扩展效率不如预训练,在更大规模时回报递减得更快。这造成了一个实践悖论:如果较大模型从强化学习中获益较少,而较小模型可以通过强化学习匹配较大模型,为什么还要投资于规模?

## 如果回到 R1

DeepSeek-R1-Zero[^5]可能是这场辩论中最令人困惑的数据点。这个模型在AIME 2024上达到71.0%(多数投票时86.7%),**使用纯强化学习而没有任何监督微调**——没有思维链示例,没有推理演示,只是从基座模型开始使用基于规则的奖励进行强化学习。该模型自发地发展出自我反思、验证和扩展推理行为,这些都从未被明确训练过。

对于能力激活假设来说,R1-Zero代表了强化学习创造真正新模式的决定性证据。这些行为——特别是自我验证和动态策略适应——是从训练过程本身涌现出来的,而不是模仿训练数据。模型通过探索和奖励反馈发现了推理策略,这些行为不可能归因于聚焦已存在的路径。

聚焦理论假设反驳说, R1-zero基座模型(DeepSeek-V3-Base)经过了大量预训练,包括接触来自网络的思维链数据，同时还经过了完整的 Post-Train（RLHF、SFT、Instuction FT 等）。潜在能力已被植入，强化学习只是激活它们。

## 我们实际知道什么

**确立的事实:**

- 强化学习训练在推理基准上可靠地将pass@1性能提高10-50+个百分点
- 群体相对策略优化(GRPO)提供与PPO相似或更好的性能,同时显著减少内存需求
- 所有当前的强化学习算法产生惊人相似的结果,性能差距低于5%
- 标准强化学习训练减少输出多样性
- 从更强教师模型的蒸馏可以引入学生基座模型中不存在的推理模式
- 单样本或少样本RLVR用最少的训练数据实现显著改进

**可重复但需要解释的现象:**

- 基座模型在高pass@k值时优于强化学习模型(两种理论有不同解释)
- 强化学习训练的模型在基座模型分布下生成较低困惑度的解决方案
- 延长的强化学习训练(2000+步)显示持续Scaling而无平台期
- 存在zero-to-hero的OOD任务,基座模型完全失败而强化学习模型成功

## 参考文献

仅列举我觉得对 blog 非常关键，值得一读的论文，格式都是 claude 给我整理的

[^1]: Yue, Y., et al. (2025). Does Reinforcement Learning Really Incentivize Reasoning Capacity in LLMs Beyond the Base Model? arXiv:2504.13837. [https://arxiv.org/abs/2504.13837](https://arxiv.org/abs/2504.13837)

[^2]: Liu, M., et al. (2025). ProRL: Prolonged Reinforcement Learning Expands Reasoning Boundaries in Large Language Models. arXiv:2505.24864. [https://arxiv.org/abs/2505.24864](https://arxiv.org/abs/2505.24864)

[^3]: Wen, X., et al. (2025). Reinforcement Learning with Verifiable Rewards Implicitly Incentivizes Correct Reasoning in Base LLMs. arXiv:2506.14245. [https://arxiv.org/html/2506.14245v1](https://arxiv.org/html/2506.14245v1)

[^4]: Hou, et al. (2024). Does RLHF Scale? Exploring the Impacts from Data, Model, and Method. arXiv:2412.06000. [https://arxiv.org/html/2412.06000v1](https://arxiv.org/html/2412.06000v1)

[^5]: DeepSeek-AI. (2025). DeepSeek-R1: Incentivizing Reasoning Capability in LLMs via Reinforcement Learning. arXiv:2501.12948. [https://arxiv.org/pdf/2501.12948](https://arxiv.org/pdf/2501.12948)

<script type="module" src="{{ '/assets/film/embed.js' | relative_url }}"></script>
