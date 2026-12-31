# Offline, reproducible demonstration of prompt-style comparison.
# The predictions below are fixed teaching data, not real LLM outputs.

golden_set = [
    ("When is the library open?", "Library hours are 9 AM to 5 PM.", "hours"),
    ("How can I get a bonafide certificate?", "Apply at the student section.", "certificate"),
    ("Where do I pay tuition fees?", "Pay through the college fee portal.", "fees"),
    ("Who handles attendance queries?", "Contact the class mentor.", "attendance"),
    ("Where is the examination timetable?", "Check the examination portal.", "timetable"),
    ("How do I reset my portal password?", "Use the forgot password option.", "password"),
    ("When does the bus leave?", "Bus timings are available from transport office.", "transport"),
    ("How do I request a transcript?", "Submit a transcript request to the examination branch.", "transcript"),
    ("Where can I report a Wi-Fi issue?", "Report it to the campus IT helpdesk.", "wifi"),
    ("How do I join a club?", "Contact the student activity coordinator.", "club"),
]

# Each list represents the answer-quality decision for the same 10 examples.
# 1 = correct answer; 0 = incorrect answer.
simulated_results = {
    "Zero-shot":       [1, 1, 1, 0, 1, 0, 1, 0, 1, 0],
    "Few-shot":        [1, 1, 1, 1, 1, 1, 1, 0, 1, 0],
    "Role prompting":  [1, 1, 1, 1, 1, 1, 1, 1, 1, 0],
}

def main():
    print("WEEK 20: ZERO-SHOT vs FEW-SHOT vs ROLE PROMPTING")
    print("Golden set size:", len(golden_set))
    print("\nIllustrative evaluation results")
    print("-" * 52)

    for method, results in simulated_results.items():
        correct = sum(results)
        accuracy = correct / len(golden_set) * 100
        print(f"{method:16} Correct: {correct}/10   Accuracy: {accuracy:.1f}%")

    print("\nPrompting styles:")
    print("Zero-shot: Give an instruction without examples.")
    print("Few-shot: Give a few question-and-answer examples.")
    print("Role prompting: Specify the role the model should perform.")

    print("\nConclusion: In this simulated dataset, role prompting has the")
    print("highest accuracy. Real conclusions require running a real model")
    print("on the same golden set under controlled settings.")

if __name__ == "__main__":
    main()
