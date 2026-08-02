def add(a, b):
    return a + b


def subtract(a, b):
    if b > a:
        raise ValueError(
            "result cannot be negative"
        )

    return a-b
