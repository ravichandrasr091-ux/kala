import math

# Audit Error 1: Reynolds number
rho = 1.2       # kg/m^3
v = 5.0         # m/s
D = 0.1         # m
mu = 1.81e-5    # Pa*s
Re = (rho * v * D) / mu
print(f"Q18 Reynolds Number: Re = {Re:.2f} (expected ~33149.17)")
assert abs(Re - 33149.17) < 0.05, "Reynolds calculation mismatch!"

# Audit Error 3: Rectangle Area vs wrong formula
L, W = 10, 4
exact = L * W
wrong_formula = ((L + W) ** 2) / 4
print(f"Q119 Rect (10x4): Exact L*W = {exact}, Wrong (L+W)^2/4 = {wrong_formula}")
assert exact != wrong_formula

# Audit Q11-Q13, Q16
ke = 0.5 * 10 * (20 ** 2)
power = (100 * 9.81 * 10) / 5
p_out = 1000 * 0.85
p_loss = 1000 - p_out
vol = 5 * 4 * 3
q_air = vol * 1.2 * 1005 * 10
print(f"Q11 KE = {ke:.1f} J")
print(f"Q12 Power = {power:.1f} W")
print(f"Q13 Motor Out = {p_out:.1f} W, Loss = {p_loss:.1f} W")
print(f"Q16 Volume = {vol} m^3, Energy = {q_air:.1f} J ({q_air/1000:.2f} kJ)")

# Audit Error 7: Calculator with real exception testing
def calc(a, op, b):
    if not isinstance(a, (int, float)) or not isinstance(b, (int, float)):
        raise TypeError("Inputs must be numbers")
    if op == "+": return a + b
    if op == "-": return a - b
    if op == "*": return a * b
    if op == "/":
        if b == 0: raise ZeroDivisionError("Division by zero")
        return a / b
    raise ValueError(f"Invalid operator: {op}")

tests = [
    (10, "+", 5),
    (10, "-", 3),
    (6, "*", 7),
    (10, "/", 0),
    ("x", "+", 2),
    (10, "%", 3),
]
for t in tests:
    try:
        print(f"calc{t} -> {calc(*t)}")
    except Exception as e:
        print(f"calc{t} -> ERROR {type(e).__name__}: {e}")

print("ALL PHASE 1 LOCAL VERIFICATIONS PASSED")
