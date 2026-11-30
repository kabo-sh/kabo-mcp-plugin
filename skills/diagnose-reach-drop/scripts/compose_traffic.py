#!/usr/bin/env python3
"""Write the report: code-owned conclusion, evidence and limits around the model's written analysis."""
import argparse
import json
import math
import sys
from pathlib import Path

sys.dont_write_bytecode = True
from analyze_traffic import build, fields, load, require, text
from render_traffic import coverage_gaps, snapshot_context
from creator_evidence import evidence as creator_evidence


FINAL_BEGIN = "KABO_FINAL_REPLY_BEGIN"
FINAL_END = "KABO_FINAL_REPLY_END"

# The platform's own status screens: the only place a restriction shows. Same wording as the account review's
# status check. TikTok and YouTube show status per video; Instagram shows it once for the account.
PLATFORM_STATUS_CHECK = {
    "en": {
        "title": "Check for a platform restriction first",
        "youtube": "Open YouTube Studio → Content and look at the Restrictions column for each video that underperformed (copyright, age or monetization). A strong video on the same channel does not clear a weak one.",
        "tiktok": "Open Analytics → Performance on each video that underperformed and look for a notice that it is not eligible for the For You feed, with its appeal option. A strong video on the same account does not clear a weak one.",
        "instagram": "Open Settings → Account → Account Status and check recommendation eligibility, feature restrictions and removed content. Instagram shows this once for the whole account.",
        "after": "A notice there is the platform's own answer: appeal it or fix what it names first. With no notice, the platform reports no restriction, and the analysis below looks at the posts themselves.",
    },
    "zh-CN": {
        "title": "先排查平台限制",
        "youtube": "打开 YouTube Studio → Content，逐条查看表现差的视频在 Restrictions 一列有没有版权、年龄或变现限制；同频道其他视频表现好，不能替它排除。",
        "tiktok": "逐条打开表现差的视频的 Analytics → Performance，看有没有「不符合推荐页条件」的提示和申诉入口；同账号其他视频表现好，不能替它排除。",
        "instagram": "打开设置 → 账号 → 账号状态，检查推荐资格、功能限制和被移除的内容；Instagram 在这里按整个账号显示。",
        "after": "如果那里有提示，那就是平台给的答案：先按提示申诉或修改。没有提示，就是平台没有报告限制，下面的分析看内容本身。",
    },
}


def status_check_section(assessment: dict, zh: bool) -> str:
    """Concrete status-check steps when a question asked for them; public counts never decide this."""
    if not any(finding.get("platform_status_check") for finding in assessment["questions"]):
        return ""
    text = PLATFORM_STATUS_CHECK["zh-CN" if zh else "en"]
    return f"## {text['title']}\n\n{text[assessment['platform']]}\n\n{text['after']}\n\n"


def answer_text(finding, answer, zh=False):
    """Render quantitative verdicts from assessed facts, not retyped numbers."""
    if isinstance(answer, dict):
        fields(answer, {"ref"})
        if answer["ref"] == "traffic_verdict":
            refs = {"recent_drop": "performance_change_verdict", "growth": "growth_verdict",
                    "traffic_sources": "traffic_source_change_verdict"}
            messages = []
            for fact in finding.get("facts", []):
                kind = finding.get("kind")
                comparable = (fact.get("change") or {}).get("ratio" if kind == "recent_drop" else "difference")
                if kind == "traffic_sources":
                    comparable = (fact.get("share_change") or {}).get("difference")
                measured = type(comparable) in (int, float) and math.isfinite(comparable)
                if kind in refs and (measured or (kind == "growth" and fact.get("target_evaluation"))):
                    message = answer_text({**finding, "facts": [fact]}, {"ref": refs[kind]}, zh)
                    if len(finding["facts"]) > 1:
                        message = str(fact.get("format", fact.get("source", fact["type"]))) + ": " + message
                    messages.append(message)
            if messages:
                return "\n\n".join(messages)
            return ("现有记录尚不足以完成所需比较；下方证据与缺口说明可判断的范围，不能据此确认原因或平台限制。" if zh else
                    "The available records do not yet support the requested comparison. The evidence and gaps below delimit what is known; they do not establish a cause or platform enforcement.")
        if answer["ref"] == "performance_change_verdict":
            require(finding.get("kind") == "recent_drop", "performance change verdict requires a recent-drop question")
            performance = [fact for fact in finding.get("facts", []) if fact.get("type") == "performance"]
            require(len(performance) == 1, "performance change verdict requires exactly one assessed performance fact")
            fact = performance[0]
            change = fact.get("change")
            require(isinstance(change, dict) and type(change.get("ratio")) in (int, float)
                    and math.isfinite(change["ratio"]),
                    "performance change verdict requires a finite comparison ratio")
            lower = change["ratio"] < 1
            limits = set(fact.get("limits", []))
            age_limited = bool(limits & {"different_observation_ages", "unknown_observation_ages"})
            reading = fact.get("age_reading") or {}
            if age_limited and reading:
                # At delivery the model does not necessarily translate the script's original sentence, so, like the adjacent
                # conclusions, give both a Chinese and an English version.
                if reading["basis"] == "recent_younger_not_lower":
                    return ("近期内容发布时间更短，当前累计中位数却不低于前期，所以没有下降迹象；这不能说明原因或平台状态。"
                            if zh else
                            "The recent posts are younger, yet their current cumulative median is not lower, so there "
                            "is no sign of a decline, though this does not establish the cause or platform status.")
                hours = reading["median_age_gap_hours"]
                span = (f"{hours / 24:.1f}".rstrip("0").rstrip(".") + (" 天" if zh else " days") if hours >= 24
                        else f"{hours:.0f}" + (" 小时" if zh else " hours"))
                return (f"近期中位数低于前期，但近期内容的发布时长中位数比前期少约 {span}；这份快照分不开差距中有多少来自"
                        "累积时间，也不能确认原因或平台限制。"
                        if zh else
                        f"The recent median is lower, but the recent posts are about {span} younger at the median; "
                        "this snapshot cannot separate how much of the gap comes from that age difference, its cause, "
                        "or platform enforcement.")
            if age_limited:
                messages = (
                    ("近期内容目前的典型播放比前期低，但它们发布时间长短不一，还看不出是真下滑还是时间没到；这也说明不了原因或平台限制。",
                     "Recent posts currently get fewer views than earlier ones, but they were counted after different amounts of time, so this can't yet tell a real drop from posts that are still collecting views. It also doesn't show the cause or a platform restriction."),
                    ("近期内容目前的典型播放不低于前期，不过它们发布时间长短不一，所以这也不算确认没有下滑；这说明不了原因或平台限制。",
                     "Recent posts are not behind earlier ones right now, though they were counted after different amounts of time, so this doesn't confirm there is no drop either. It doesn't show the cause or a platform restriction."),
                )
                return messages[0 if lower else 1][0 if zh else 1]
            messages = (
                ("按同样的指标、在发布同样时长时比较，近期内容的典型播放更低：这是真实的下滑信号；它说明不了原因或平台限制。",
                 "Compared on the same metric at the same age, recent posts get fewer views than earlier ones: this is a real drop. It doesn't show the cause or a platform restriction."),
                ("按同样的指标、在发布同样时长时比较，近期内容没有变低；这预测不了之后的走势，也说明不了原因或平台限制。",
                 "Compared on the same metric at the same age, recent posts are not lower. This doesn't predict what comes next, or show a cause or a platform restriction."),
            )
            return messages[0 if lower else 1][0 if zh else 1]
        if answer["ref"] == "traffic_source_change_verdict":
            require(finding.get("kind") == "traffic_sources",
                    "traffic source verdict requires a traffic-source question")
            facts = [fact for fact in finding.get("facts", []) if fact.get("type") == "traffic_sources"]
            require(len(facts) == 1, "traffic source verdict requires exactly one assessed source fact")
            fact = facts[0]
            share = (fact.get("share_change") or {}).get("difference")
            per_post = (fact.get("per_post_count_change") or {}).get("difference")
            require(type(share) in (int, float) and math.isfinite(share),
                    "traffic source verdict requires a measured share change")
            if type(per_post) in (int, float) and math.isfinite(per_post):
                share_word = ("下降" if share < 0 else "上升" if share > 0 else "持平") if zh else (
                    "fell" if share < 0 else "rose" if share > 0 else "was unchanged")
                count_word = ("下降" if per_post < 0 else "上升" if per_post > 0 else "持平") if zh else (
                    "fell" if per_post < 0 else "rose" if per_post > 0 else "was unchanged")
                return (f"同窗口比较中，该来源占比{share_word}，估算的单条来源量也{count_word}；这是来源结构与表现信号，不能单独证明平台限制。"
                        if zh else
                        f"On the matched window, this source's share {share_word} and its estimated per-record source amount {count_word}. This is a source-mix and performance signal, not proof of platform enforcement.")
            amount = (fact.get("count_change") or {}).get("difference")
            if (fact.get("window_basis") or [None])[0] == "calendar" and type(amount) in (int, float) and math.isfinite(amount):
                # estimated_from_share marks a group with at least one share-derived row, so it cannot tell a
                # wholly estimated amount from a partly estimated one.
                estimated = any(group.get("estimated_from_share") for group in fact.get("groups", []))
                if zh:
                    share_zh = "下降" if share < 0 else "上升" if share > 0 else "持平"
                    amount_zh = "下降" if amount < 0 else "上升" if amount > 0 else "持平"
                    amount_label = "来源量（至少部分由所给占比估算）" if estimated else "来源量"
                    return (f"在所给数据的两个日历周期之间，该来源占比{share_zh}，{amount_label}{amount_zh}；"
                            "这只描述所给数据，不说明原因或平台限制。")
                amount_name = "its amount, at least partly estimated from the reported shares," if estimated else "its amount"
                share_word = "fell" if share < 0 else "rose" if share > 0 else "was unchanged"
                amount_word = "fell" if amount < 0 else "rose" if amount > 0 else "was unchanged"
                return (f"Between the two calendar periods in the supplied data, this source's share {share_word} and "
                        f"{amount_name} {amount_word}, which describes the supplied data, not a cause or platform enforcement.")
            return ("现有同窗口数据可以判断该来源占比变化，但缺少匹配的总量，不能确定绝对来源量如何变化，也不能据此证明平台限制。"
                    if zh else
                    "The matched-window data establishes the source-share change, but without matching totals it cannot establish the absolute source-amount change or platform enforcement.")
        if answer["ref"] == "growth_verdict":
            require(finding.get("kind") == "growth", "growth verdict requires a growth question")
            facts = [fact for fact in finding.get("facts", [])
                     if fact.get("type") in {"performance", "period_totals"}]
            require(len(facts) == 1, "growth verdict requires exactly one assessed growth fact")
            fact = facts[0]
            target = fact.get("target_evaluation")
            if target is not None:
                last = target["groups"][-1]
                if target["basis"] == "each_record":
                    met = last["met_n"] == last["n"] and last["n"] > 0
                else:
                    met = bool(last["met"])
                return (("所选末期记录已达到用户定义的目标；当前证据仍只覆盖这些同口径阶段，是否稳定需要后续同龄记录复核。" if met else
                         "所选末期记录尚未达到用户定义的目标；孤立高值不能替代逐条或典型表现目标，具体瓶颈仍需对应的分发与观看证据。")
                        if zh else
                        ("The selected latest records meet the user's defined target. The evidence still covers only these matched-basis periods, so stability needs later same-age records." if met else
                         "The selected latest records do not meet the user's defined target. An isolated peak does not replace a per-record or typical-performance target, and the specific bottleneck still needs matching distribution and viewing evidence."))
            change = (fact.get("change") or {}).get("difference")
            require(type(change) in (int, float) and math.isfinite(change),
                    "growth verdict requires a finite period comparison")
            if fact["type"] == "period_totals":
                if zh:
                    direction = "提高" if change > 0 else "下降" if change < 0 else "没有变化"
                    return f"所选阶段的周期总量{direction}；这不等于单条表现也同样变化，也不能证明发布数量是原因。"
                direction = "improved" if change > 0 else "declined" if change < 0 else "was unchanged"
                return (f"The period total across the selected stages {direction}. "
                        "This does not establish the same change in per-post performance or prove posting volume as the cause.")
            direction = ("提高" if change > 0 else "下降" if change < 0 else "没有变化") if zh else (
                "improved" if change > 0 else "declined" if change < 0 else "was unchanged")
            return (f"所选阶段的典型表现{direction}；这只描述这些记录，不能单独确定长期趋势或具体原因。" if zh else
                    f"Typical performance across the selected periods {direction}. This describes only these records and does not by itself establish a long-term trend or its cause.")
        require(answer["ref"] == "audience_target_verdict" and finding.get("audience_target") is not None,
                "unknown structured answer reference")
        status = finding.get("audience_verdict", "unmeasured")
        provisional = finding["audience_target"]["definition"]["status"] == "provisional"
        messages = ({
            "met": ("同口径受众数据达到暂定操作目标；该目标仍待用户确认，且这不证明平台内部归类或处罚。",
                    "The same-basis audience data meets the provisional operating target, which still needs user confirmation and does not establish an internal platform category or penalty."),
            "not_met": ("同口径受众数据尚未达到暂定操作目标；该目标仍待用户确认，且这不证明平台内部归类或处罚。",
                        "The same-basis audience data does not meet the provisional operating target, which still needs user confirmation and does not establish an internal platform category or penalty."),
            "baseline_only": ("当前同口径受众数据可作为暂定目标基线，但该目标仍待用户确认，单个窗口也不能判断是否正在改善。",
                              "The current same-basis audience data can serve as a provisional target baseline, but the target still needs user confirmation and one window cannot establish improvement."),
            "unknown": ("当前同口径受众数据不足以判断是否达到暂定操作目标；该目标仍待用户确认，也不能据此判断平台内部归类或处罚。",
                        "The current same-basis audience data cannot establish whether the provisional operating target is met; the target still needs user confirmation and does not establish an internal platform category or penalty."),
            "mixed": ("不同同口径受众记录对暂定目标的判断不一致；该目标仍待用户确认，也不能据此判断平台内部归类或处罚。",
                      "Same-basis audience records give mixed results for the provisional target, which still needs user confirmation and does not establish an internal platform category or penalty."),
            "unmeasured": ("现有证据没有按暂定目标的维度和统计对象测量实际受众；该目标仍待用户确认，匹配情况尚无法判断。",
                           "The available evidence does not measure the actual audience on the provisional target's dimension and population; the target still needs user confirmation and fit remains unassessed."),
        } if provisional else {
            "met": ("同口径受众数据达到用户定义的目标；这描述实际触达结果，不证明平台内部归类或处罚。",
                    "The same-basis audience data meets the user's stated target. This describes observed reach, not an internal platform category or penalty."),
            "not_met": ("同口径受众数据尚未达到用户定义的目标；这描述实际触达结果，不证明平台内部归类或处罚。",
                        "The same-basis audience data does not yet meet the user's stated target. This describes observed reach, not an internal platform category or penalty."),
            "baseline_only": ("当前同口径受众数据可作为目标基线，但单个窗口不能判断目标是否正在改善，也不能证明平台内部归类或处罚。",
                              "The current same-basis audience data can serve as the target baseline, but one window cannot establish improvement or an internal platform category or penalty."),
            "unknown": ("当前同口径受众数据不足以确定是否达到用户定义的目标，也不能证明平台内部归类或处罚。",
                        "The current same-basis audience data cannot establish whether the user's target is met or an internal platform category or penalty."),
            "mixed": ("不同同口径受众记录对目标的判断不一致，不能合并成一个已达成或未达成结论，也不能证明平台内部归类或处罚。",
                      "Same-basis audience records give mixed target results; they cannot be collapsed into a met/not-met verdict or establish an internal platform category or penalty."),
            "unmeasured": ("现有证据没有按目标的维度和统计对象测量实际受众，因此不能判断是否与目标匹配，也不能据此判断平台内部归类或处罚。",
                           "The available evidence does not measure the actual audience on the target dimension and population, so target fit and any internal platform category or penalty remain unassessed."),
        })
        require(status in messages, "unknown audience verdict")
        return messages[status][0 if zh else 1]
    raise ValueError("unknown structured answer reference")


def verdict(finding: dict, zh: bool) -> str:
    ref = "audience_target_verdict" if finding.get("audience_target") is not None else "traffic_verdict"
    return answer_text(finding, {"ref": ref}, zh)


def compose(assessment: dict, analyses: dict, language="zh-CN") -> str:
    """Code writes the conclusion, evidence and limits; the model's written analysis fills the rest."""
    zh = language == "zh-CN"
    gaps = [gap for gap in coverage_gaps(assessment) if gap != "imported_public_snapshot_not_fixed_age_history"]
    parts = []
    for finding in assessment["questions"]:
        analysis = analyses.get(finding["id"], {})
        section = ["## " + finding["ask"], "", verdict(finding, zh)]
        if analysis.get("interpretation"):
            section += ["", analysis["interpretation"]]
        need = analysis.get("need")
        if need:
            section += ["", "### 先补充这些数据" if zh else "### Data to add first"]
            section += ["- " + item for item in need["items"]]
            if need.get("why"):
                section += ["", ("为什么：" if zh else "Why: ") + need["why"]]
        steps = analysis.get("next_steps") or []
        if steps:
            section += ["", "### 建议的下一步（尚未执行）" if zh else "### Suggested next steps (not yet performed)"]
            labels = (("看什么", "结果怎么用", "开头方案") if zh else ("What to check", "Then", "Opening"))
            for step in steps:
                section += ["", "**" + step["do"] + "**"]
                section += [f"- {label}：{step[key]}" if zh else f"- {label}: {step[key]}"
                            for label, key in zip(labels, ("check", "then", "opening")) if step.get(key)]
        elif finding.get("intent") == "act" and not need:
            section += ["", "本次没有形成可执行的下一步。" if zh else "No next step was formed this time."]
        body = creator_evidence(finding, zh, analysis.get("detail") == "full", assessment.get("sources"))
        if body:
            section += ["", body.rstrip()]
        if analysis.get("hypotheses"):
            section += ["", "### 可能解释（尚未证实）" if zh else "### Possible explanations (unconfirmed)"]
            section += ["- " + h for h in analysis["hypotheses"]]
        if analysis.get("notes"):
            section += ["", "部分分析未通过数字核对或内容不完整，已省略。" if zh else
                        "Part of the analysis failed the number check or was incomplete and was left out."]
        parts.append("\n".join(section))
    return (("# 流量问题分析\n\n这些数值描述表现，不证明平台限流或具体原因。\n\n" if zh else
             "# Traffic analysis\n\nThese measurements describe performance, not platform enforcement or its causes.\n\n")
            + status_check_section(assessment, zh)
            + (snapshot_context(assessment, zh) + "\n\n" if assessment.get("imported_snapshot") else "")
            + (("样本与证据限制：\n" if zh else "Coverage gaps:\n")
               + "\n".join("- " + gap for gap in gaps) + "\n\n" if gaps else "")
            + "\n\n".join(parts) + "\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("assessment", type=Path)
    parser.add_argument("--case", type=Path, required=True)
    parser.add_argument("--analysis", type=Path)
    parser.add_argument("--synthesis", type=Path, required=True)
    parser.add_argument("--language", choices=["en", "zh-CN"], default="zh-CN")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    try:
        assessment = load(args.assessment)
        source_analysis = load(args.analysis) if args.analysis else None
        require(assessment == build(load(args.case), source_analysis),
                "assessment is not bound to the provided source inputs")
        from synthesis import read
        analyses, _ = read(args.synthesis.read_text(encoding="utf-8"), assessment, source_analysis)
        report = compose(assessment, analyses, args.language)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(report, encoding="utf-8")
        print(json.dumps({"status": "ok", "creator_report": str(args.output)}, ensure_ascii=False), file=sys.stderr)
        # Frame the exact creator reply so the host can relay one bounded payload
        # without a second synthesis. The saved report remains plain Markdown.
        print(FINAL_BEGIN)
        print(report, end="")
        print(FINAL_END)
        return 0
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(json.dumps({"status": "failed", "error": str(error)}, ensure_ascii=False))
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
