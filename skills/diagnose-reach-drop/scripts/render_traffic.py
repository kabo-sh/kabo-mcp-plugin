#!/usr/bin/env python3
"""Compact calculated evidence for final delivery, not a complete account report."""
from __future__ import annotations

import sys

sys.dont_write_bytecode = True
from analyze_traffic import require, window


# Each limit is one plain sentence and one step the creator can take. Final delivery may paraphrase them in the
# creator's language but keeps every one.
LIMITS = {
    "unknown_audience_window": "We don't know which dates this audience breakdown covers. Next: export it again with the date range shown.",
    "excluded_by_explicit_age_policy": "Posts newer than the age you set were left out. Next: check them again once they reach that age.",
    "missing_requested_metric": "Some posts are missing this number (missing, not zero). Next: add it from your analytics for those posts.",
    "missing_same_format_comparator": "Some formats have no earlier posts of the same kind to compare with. Next: compare them once you have a few more posts in that format.",
    "single_observation_not_repeatability_evidence": "One post can't show a pattern. Next: see whether it repeats on your next two or three posts.",
    "approximate_supplied_value": "A group's number is a rough total, not per-post figures, so the change is approximate. Next: add per-post numbers for a firmer comparison.",
    "no_comparison_group": "There is only one group, so there is nothing to compare it with. Next: add the same numbers for an earlier period.",
    "different_observation_ages": "Recent posts have had less time to collect views than older ones, so part of the gap may just be time. Next: compare again once the recent posts have been up as long as the earlier ones.",
    "unknown_observation_ages": "For some posts we don't know how long they had been up when counted. Next: note each post's publish date and the date you read its numbers.",
    "excluded_unknown_age_under_explicit_policy": "Posts with no known publish date were left out. Next: add their publish dates to include them.",
    "chronology_uses_declared_groups": "The order of periods follows your labels, because full publish dates were missing. Next: add publish dates to confirm the order.",
    "format_unverified": "The content format (for example short or long video) wasn't confirmed. Next: say which posts are which format if they differ.",
    "observed_periods_only_not_long_term_proof": "This covers only the periods shown, not a long-term trend. Next: check again after a few more weeks of posts.",
    "sample_sum_is_not_calendar_traffic": "Adding up post views is not the same as the account's views in that period. Next: use the period total from your analytics instead.",
    "period_total_not_per_post_improvement": "A higher period total can come from posting more, not from each post doing better. Next: compare views per post as well.",
    "incompatible_metric_population_source_or_window": "The periods measure different things or different time spans, so they were not compared. Next: export both with the same metric and the same length of time.",
    "nonadditive_metric_cannot_sum_across_content": "Reach counts unique viewers, so it can't be added up across posts. Next: use the account's reach total for the period.",
    "different_calendar_windows_within_group": "Posts in the same group cover different date ranges. Next: use one date range per group.",
    "absolute_counts_estimated_from_reported_shares": "Source counts were worked out from percentages, so they are rounded. Next: use exact counts from your analytics if you have them.",
    "unequal_post_counts_sum_not_per_post_change": "The periods have different numbers of posts, so totals can mislead. Next: read the per-post figures instead.",
    "share_undefined_when_total_missing_or_zero": "A share can't be worked out when the total is missing or zero. Next: add the total for that period.",
    "overlapping_or_reversed_calendar_windows": "The date ranges overlap or are in the wrong order. Next: give two separate periods, earlier one first.",
    "audience_dimension_or_population_mismatch": "Your target and the audience data describe different things (for example age versus country), so they can't be matched. Next: export the audience breakdown on the same dimension as your target.",
    "target_categories_missing_in_partial_distribution": "The audience breakdown is partial, so the target share is a range, not an exact figure. Next: export the full breakdown.",
    "demographics_do_not_establish_interests_or_algorithm_category": "Age, gender or location don't show what your viewers are interested in or how the platform files your account. Next: look at which topics bring the most follows or repeat viewers.",
}

MISSING = {
    "source_observations_not_selected": "This comparison has no complete earlier/recent source records selected. Reuse available totals and windows; obtain source counts or shares and confirm they match the same observations.",
    "audience_measurement_window": "the actual measurement window of this audience breakdown",
    "one_actual_calendar_total_per_comparison_period": "one actual calendar total per period, not summed cumulative post counts",
    "earlier_and_recent_performance_records": "earlier and recent performance records",
    "same_post_age_measurements_for_stronger_comparison": "measurements captured at matching post ages",
    "earlier_and_recent_source_totals_and_shares": "earlier and recent source counts/shares matched to the contents, population and windows of available totals; supply matching totals only where missing",
    "matching_measurement_basis": "source records with the same measurement basis",
    "matching_source_totals": "missing totals on the same measurement basis",
    "matching_source_counts_or_shares": "missing source counts, or shares paired with matching totals",
    "deduplicated_period_totals": "deduplicated totals for each period",
    "aligned_calendar_window": "aligned calendar-window data",
    "disjoint_ordered_windows": "ordered, disjoint earlier and recent windows",
    "target_audience_dimension_population_and_categories": "target audience dimension, population and categories",
    "actual_audience_distribution_for_requested_window": "the actual audience breakdown for the requested window",
    "actual_audience_on_target_dimension_and_population": "actual audience data matching the target dimension and population",
}


def fmt(value):
    return "—" if value is None else f"{value:,.2f}".rstrip("0").rstrip(".")


def percent(value):
    return "—" if value is None else f"{value * 100:.2f}%"


def window_label(value, _language=None):
    if value is None:
        return "Measurement window unknown"
    if value["kind"] == "calendar":
        _, hours, precision = window(value)
        duration = f"{fmt(hours / 24)} days" if precision == "date" else f"{fmt(hours)} hours"
        return f"Calendar window: {value['start']} → {value['end']} (end exclusive, {duration})"
    return f"Post-publication observation age: {fmt(value['hours'])} hours"


def measurement_window(value, _language=None):
    label = window_label(value)
    if value is None:
        return label
    if value["kind"] == "calendar":
        return label + ". To compare, use two date ranges of the same length and the same metric."
    return label + ". To compare, check again when the posts have been up for the same number of hours."


def snapshot_context(value, _language=None):
    snapshot = value.get("imported_snapshot")
    if snapshot is None:
        return ""
    prefix = f"{snapshot['record_count']} · {snapshot['observed_at']}"
    return ("Imported account snapshot (records · observed at): " + prefix +
            ". Post ages are observation time minus publication time. Upstream maturity parameters filter samples, not define a common observation age. Group statistics below are recalculated from the selected records.")


def group_label(group):
    dates = group["publication_range"]
    label = f"{dates[0][:10]} → {dates[1][:10]}" if dates else group["label"]
    return label + (" (approximate)" if group.get("approximate") else "")


def coverage_gaps(value: dict) -> list[str]:
    """Keep authored and imported source gaps, in order, without changing native evidence."""
    imported = value.get("imported_snapshot") or {}
    source = ((imported.get("coverage") or {}).get("source_coverage") or {}).get("limitations") or []
    authored = value.get("coverage") or []
    require(isinstance(authored, list) and isinstance(source, list)
            and all(isinstance(gap, str) for gap in [*authored, *source]), "coverage gaps must be text arrays")
    return list(dict.fromkeys([*authored, *source]))


SOURCE_LABELS = {
    "user_supplied": "Source: user-supplied, not verified.",
    "owner_export": "Source: owner export supplied by the user.",
}


def render(value: dict, language: str = "en") -> str:
    """Render fixed machine evidence in English; final delivery owns localization."""
    lines = ["# Traffic analysis", "",
             "These measurements describe performance, not platform enforcement or its causes."]
    context = snapshot_context(value)
    if context:
        lines += ["", context]
    coverage = coverage_gaps(value)
    if coverage:
        lines += ["", "## 样本与证据限制" if language == "zh-CN" else "## Coverage gaps"]
        lines += ["- " + item for item in coverage]
    source_kinds = {source["id"]: source["kind"] for source in value.get("sources", [])}
    for question in value["questions"]:
        lines += ["", "## " + question["ask"], ""]
        target = question.get("audience_target")
        if target:
            basis = " · ".join([target["population"], target["dimension"],
                                ", ".join(target["categories"])])
            criterion = target["criterion"]
            criterion_text = {
                "largest_share": "share greater than every other reported category",
                "increase": "increase over a same-basis baseline",
            }.get(criterion["kind"]) or "share of at least " + percent(criterion["value"])
            definition = target["definition"]
            provisional = definition["status"] == "provisional"
            heading = ("Provisional operating target (confirm): " if provisional else
                       "User-stated target basis (not an observed result): ")
            lines.append(heading + basis + " · " + criterion_text)
            if provisional:
                lines.append("Please confirm: " + definition["confirmation"])
            lines += ["Evaluate this target on its own basis, not a proxy or required growth in unrelated metrics. State operational guardrails separately.", ""]
        if not question["facts"]:
            lines.append("The available evidence cannot resolve this question.")
        if question.get("available_measurements"):
            lines.append("Measurements already available elsewhere in this case (source-data matching not established):")
            for available in question["available_measurements"]:
                basis = "post records" if available["basis"] == "performance" else "calendar-period total records"
                lines.append(f"- {available['metric']} · {len(available['record_ids'])} {basis}")
            lines.append("These measurements are not missing. Confirm matching contents, population and window, then obtain the missing source counts or shares; these values alone are not source traffic.")
        for fact in question["facts"]:
            if fact["type"] == "performance":
                lines += [f"{fact['format']} · {fact['metric']}", ""]
                # Non-public sources (user-stated, self-exported) are marked one by one, so the reader can tell which numbers
                #   have not been verified.
                kind = source_kinds.get(fact.get("source_ref"))
                if kind in SOURCE_LABELS:
                    lines += [SOURCE_LABELS[kind], ""]
                lines += [
                          "| Group | Measured/selected | Median | Peak | Observation age (hours) |",
                          "|---|---:|---:|---:|---|"]
                for group in fact["groups"]:
                    ages = group["age_hours"]
                    span = "—" if ages is None else f"{fmt(ages['min'])}–{fmt(ages['max'])}"
                    lines.append(f"| {group_label(group)} | {group['n']}/{group['selected_n']} | {fmt(group['median'])} | {fmt(group['max'])} | {span} |")
                if fact["change"]:
                    change = fact["change"]
                    last, first = fact["groups"][-1], fact["groups"][0]
                    basis = f"{group_label(last)} ({fmt(last['median'])}) ÷ {group_label(first)} ({fmt(first['median'])})"
                    result = "undefined with zero baseline" if change["ratio"] is None else fmt(change["ratio"]) + "×"
                    lines += ["", "Median comparison (last ÷ first): " + basis + " = " + result]
                reading = fact.get("age_reading") or {}
                if reading.get("basis") == "recent_lower_younger":
                    lines.append(f"Median age gap (earlier − recent): {fmt(reading['median_age_gap_hours'])} hours.")
                if "target_evaluation" in fact:
                    target_evaluation = fact["target_evaluation"]
                    current = target_evaluation["groups"][-1]
                    lines.append(f"User target ({fact['metric']}): {fmt(target_evaluation['value'])}")
                    if target_evaluation["basis"] == "each_record":
                        item = f"Target basis: each record; last group meeting target: {current['met_n']}/{current['n']}"
                        if current["decision_value"] is not None:
                            item += "; minimum " + fmt(current["decision_value"])
                        lines.append(item)
                    else:
                        lines.append("Target basis: group median; last median " + fmt(current["decision_value"]))
                    lines.append("Evaluate the goal on the user's stated basis. Other statistics may explain results, but cannot replace the goal or become unrelated co-gates.")
                if fact["target_gap"] is not None:
                    basis = "Last minimum" if fact.get("target_basis") == "each_record" else "Last median"
                    lines.append(basis + " minus user target: " + fmt(fact["target_gap"]))
            elif fact["type"] == "traffic_sources":
                per_post = fact["window_basis"][0] == "post_age"
                if per_post:
                    lines.append(window_label(fact["groups"][0]["window"]))
                lines += [f"{fact['source']} · {fact['metric']} · {fact['population']}", "",
                          ("| Group | Posts | Mean total per post | Mean source per post | Mean remaining sources per post | Weighted share |" if per_post else
                           "| Group | n | Total | Source count | Remaining sources | Weighted share |"),
                          "|---|---:|---:|---:|---:|---:|"]
                for group in fact["groups"]:
                    total = group["per_post_total_mean"] if per_post else group["total"]
                    count = group["per_post_count_mean"] if per_post else group["count"]
                    remainder = total - count if total is not None and count is not None else None
                    label = group["label"] if per_post else group["label"] + " · " + window_label(group["window"])
                    lines.append(f"| {label} | {group['n']} | {fmt(total)} | {fmt(count)} | {fmt(remainder)} | {percent(group['weighted_share'])} |")
                    if group["weighted_share"] is None and any(item is not None for item in group["reported_shares"]):
                        lines.append("Reported shares (not averaged): " +
                                     ", ".join(percent(item) for item in group["reported_shares"]))
            elif fact["type"] == "period_totals":
                lines += [f"{fact['metric']} · {fact['population']}", "",
                          "| Period | Period total | Posts published |", "|---|---:|---:|"]
                for group in fact["groups"]:
                    label = group["label"] + " · " + window_label(group["window"])
                    lines.append(f"| {label} | {fmt(group['value'])} | {fmt(group['posts_published'])} |")
                lines += ["", "Last period versus first:",
                          "| Measure | Difference (last−first) | Ratio (last÷first) | Change (difference÷first) |",
                          "|---|---:|---:|---:|"]
                for label, change in [("Period total", fact["change"]),
                                      ("Posts published", fact["publishing_change"])]:
                    ratio = change["ratio"] if change else None
                    difference = change["difference"] if change else None
                    lines.append(f"| {label} | {fmt(difference)} | {fmt(ratio)} | {percent(ratio - 1 if ratio is not None else None)} |")
                if any(change is None or change["ratio"] is None
                       for change in (fact["change"], fact["publishing_change"])):
                    lines.append("— means missing data or a zero first-period denominator; it does not mean zero change.")
            else:
                lower, upper = fact["target_share_range"]
                lines.append(f"{fact['dimension']} · {fact['population']} · {', '.join(fact['target_categories'])}: " +
                             (percent(lower) if lower == upper else f"{percent(lower)}–{percent(upper)}"))
                lines.append(measurement_window(fact["window"]))
                status = fact.get("target_status")
                if status:
                    labels = {"met": "meets target", "not_met": "does not meet target",
                              "baseline_only": "baseline only", "unknown": "undetermined"}
                    lines.append("Target status: " + labels[status])
        for code in question["limits"]:
            lines.append("- " + LIMITS[code])
        for code in question["missing"]:
            detail = MISSING.get(code, "the requested metric for missing records")
            lines.append("- Needed: " + detail)
    return "\n".join(lines).rstrip() + "\n"
