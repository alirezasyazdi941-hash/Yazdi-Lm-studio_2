/* کتابخانهٔ الگوریتم‌ها */
(function (root) {
  const L = [];
  const add = (name, keys, note, code, lang = 'py') => L.push({ name, keys, note, lang, code });
  add('جستجوی دودویی', /دودویی|باینری|binary/i, 'آرایه باید مرتب باشد. زمان O(log n).', `def binary_search(a, x):
    lo, hi = 0, len(a) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if a[mid] == x:
            return mid
        if a[mid] < x:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1

print(binary_search([1, 3, 5, 7, 9], 7))  # 3
`);
  add('مرتب‌سازی سریع', /سریع|quick/i, 'میانگین O(n log n).', `def quick_sort(a):
    if len(a) <= 1:
        return a
    p = a[len(a) // 2]
    return (quick_sort([x for x in a if x < p])
            + [x for x in a if x == p]
            + quick_sort([x for x in a if x > p]))

print(quick_sort([5, 2, 9, 1, 5, 6]))
`);
  add('مرتب‌سازی ادغامی', /ادغام|merge/i, 'همیشه O(n log n).', `def merge_sort(a):
    if len(a) <= 1:
        return a
    m = len(a) // 2
    left, right = merge_sort(a[:m]), merge_sort(a[m:])
    out, i, j = [], 0, 0
    while i < len(left) and j < len(right):
        if left[i] <= right[j]:
            out.append(left[i]); i += 1
        else:
            out.append(right[j]); j += 1
    return out + left[i:] + right[j:]

print(merge_sort([5, 2, 9, 1, 5, 6]))
`);
  add('مرتب‌سازی حبابی', /حبابی|bubble/i, 'آموزشی است؛ O(n²).', `def bubble_sort(a):
    a = a[:]
    for end in range(len(a) - 1, 0, -1):
        swapped = False
        for i in range(end):
            if a[i] > a[i + 1]:
                a[i], a[i + 1] = a[i + 1], a[i]
                swapped = True
        if not swapped:
            break
    return a

print(bubble_sort([5, 2, 9, 1]))
`);
  add('جستجوی سطح اول BFS', /bfs|سطح[\s‌]*اول/i, 'کوتاه‌ترین مسیر در گراف بی‌وزن.', `from collections import deque

def bfs(graph, start):
    seen, order, q = {start}, [], deque([start])
    while q:
        u = q.popleft()
        order.append(u)
        for v in graph.get(u, []):
            if v not in seen:
                seen.add(v)
                q.append(v)
    return order

print(bfs({'a': ['b', 'c'], 'b': ['d'], 'c': ['d']}, 'a'))
`);
  add('دایکسترا', /دایکسترا|dijkstra|کوتاه[\s‌]*ترین مسیر/i, 'وزن‌ها نباید منفی باشند.', `import heapq

def dijkstra(graph, start):
    dist, heap = {start: 0}, [(0, start)]
    while heap:
        d, u = heapq.heappop(heap)
        if d > dist[u]:
            continue
        for v, w in graph.get(u, []):
            if d + w < dist.get(v, float('inf')):
                dist[v] = d + w
                heapq.heappush(heap, (d + w, v))
    return dist

print(dijkstra({'a': [('b', 4), ('c', 1)], 'c': [('b', 2)]}, 'a'))
`);
  add('فیبوناچی', /فیبوناچی|fibonacci/i, 'بدون بازگشت تکراری؛ O(n).', `def fib(n):
    a, b = 0, 1
    for _ in range(n):
        a, b = b, a + b
    return a

print([fib(i) for i in range(10)])
`);
  add('اعداد اول (غربال)', /اعداد اول|عدد اول|prime/i, 'غربال اراتستن.', `def primes(n):
    is_p = [False, False] + [True] * (n - 1)
    for i in range(2, int(n ** 0.5) + 1):
        if is_p[i]:
            for j in range(i * i, n + 1, i):
                is_p[j] = False
    return [i for i, p in enumerate(is_p) if p]

print(primes(50))
`);
  add('بهینه‌سازی ازدحام ذرات PSO', /pso|ذرات|ازدحام/i, 'تابع هدف نمونه Sphere است؛ کمینه‌سازی.', `import random

def pso(f, dim=2, n=30, iters=200, lo=-5, hi=5, w=0.7, c1=1.5, c2=1.5):
    X = [[random.uniform(lo, hi) for _ in range(dim)] for _ in range(n)]
    V = [[0.0] * dim for _ in range(n)]
    P = [x[:] for x in X]
    g = min(P, key=f)[:]
    for _ in range(iters):
        for i in range(n):
            for d in range(dim):
                V[i][d] = (w * V[i][d]
                           + c1 * random.random() * (P[i][d] - X[i][d])
                           + c2 * random.random() * (g[d] - X[i][d]))
                X[i][d] = min(hi, max(lo, X[i][d] + V[i][d]))
            if f(X[i]) < f(P[i]):
                P[i] = X[i][:]
                if f(P[i]) < f(g):
                    g = P[i][:]
    return g, f(g)

print(pso(lambda x: sum(v * v for v in x)))
`);
  add('الگوریتم ژنتیک', /ژنتیک|genetic|\bGA\b/i, 'کروموزوم حقیقی، انتخاب تورنمنت، نخبه‌گرایی.', `import random

def ga(f, dim=2, n=40, gens=150, lo=-5, hi=5, pm=0.2):
    pop = [[random.uniform(lo, hi) for _ in range(dim)] for _ in range(n)]
    pick = lambda: min(random.sample(pop, 3), key=f)
    for _ in range(gens):
        new = [min(pop, key=f)]
        while len(new) < n:
            a, b, t = pick(), pick(), random.random()
            child = [t * x + (1 - t) * y for x, y in zip(a, b)]
            if random.random() < pm:
                i = random.randrange(dim)
                child[i] = min(hi, max(lo, child[i] + random.gauss(0, 0.5)))
            new.append(child)
        pop = new
    best = min(pop, key=f)
    return best, f(best)

print(ga(lambda x: sum(v * v for v in x)))
`);
  add('تابع تعلق فازی', /فازی|تعلق/i, 'تابع‌های مثلثی و ذوزنقه‌ای.', `def triangle(x, a, b, c):
    if x <= a or x >= c:
        return 0.0
    return (x - a) / (b - a) if x <= b else (c - x) / (c - b)

def trapezoid(x, a, b, c, d):
    if x <= a or x >= d:
        return 0.0
    if x < b:
        return (x - a) / (b - a)
    return 1.0 if x <= c else (d - x) / (d - c)

print(triangle(25, 15, 25, 35), trapezoid(18, 10, 20, 30, 40))
`);
  const api = { find: q => L.find(x => x.keys.test(q)) || null, names: () => L.map(x => x.name), all: L };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CoderLib = api;
})(typeof window !== 'undefined' ? window : globalThis);
