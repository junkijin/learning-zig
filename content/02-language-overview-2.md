---
title: 언어 개요 2부
order: 2
source: https://www.openmymind.net/learning_zig/language_overview_2/
---

앞 장에 이어 Zig 언어와 계속 친해져 보겠습니다. 이번에는 제어 흐름과, 구조체 외의 type을 살펴봅니다. 1부와 이 장을 마치면 언어의 문법 대부분을 다룬 셈이라 언어와 표준 library를 더 깊이 파고들 수 있습니다.

## 제어 흐름

Zig의 제어 흐름은 익숙해 보이겠지만, 아직 살펴보지 않은 언어의 다른 기능과 맞물리면서 synergy를 냅니다. 여기서는 제어 흐름을 빠르게 훑고, 제어 흐름이 특별하게 동작하는 기능을 다룰 때 다시 돌아오겠습니다.

논리 연산자로 `&&`와 `||` 대신 `and`와 `or`를 쓴다는 점이 눈에 띌 것입니다. 대부분의 언어가 그렇듯 `and`와 `or`는 실행 흐름을 제어합니다. 즉, 단락 평가를 합니다. `and`의 왼쪽이 `false`이면 오른쪽은 평가하지 않고, `or`의 왼쪽이 `true`이면 오른쪽은 평가하지 않습니다. Zig에서는 제어 흐름을 keyword로 나타내므로 `and`와 `or`를 씁니다.

또한 비교 연산자 `==`는 `[]const u8`, 즉 문자열 같은 slice끼리는 쓸 수 없습니다. 이때는 대개 `std.mem.eql(u8, str1, str2)`를 씁니다. 이 함수는 두 slice의 길이를 비교한 다음 byte를 비교합니다.

Zig의 `if`, `else if`, `else`는 평범합니다.

```zig
// std.mem.eql은 byte 단위로 비교합니다
// 문자열이라면 대소문자를 구분합니다
if (std.mem.eql(u8, method, "GET") or std.mem.eql(u8, method, "HEAD")) {
	// GET 요청을 처리합니다
} else if (std.mem.eql(u8, method, "POST")) {
	// POST 요청을 처리합니다
} else {
	// ...
}
```

> `std.mem.eql`의 첫 번째 인수는 type이며, 여기서는 `u8`입니다. 처음으로 만난 generic 함수입니다. 나중에 더 자세히 살펴보겠습니다.

위 예제는 ASCII 문자열을 비교하는데, 아마 대소문자를 구분하지 않아야 할 것입니다. 그렇다면 `std.ascii.eqlIgnoreCase(str1, str2)`가 더 나은 선택입니다.

삼항 연산자는 없지만 `if/else`를 다음과 같이 쓸 수 있습니다.

```zig
const super = if (power > 9000) true else false;
```

`switch`는 if/else if/else와 비슷하지만 모든 경우를 빠짐없이 다룬다는 장점이 있습니다. 즉, 다루지 않은 경우가 있으면 compile error가 납니다. 다음 code는 compile되지 않습니다.

```zig
fn anniversaryName(years_married: u16) []const u8 {
	switch (years_married) {
		1 => return "paper",
		2 => return "cotton",
		3 => return "leather",
		4 => return "flower",
		5 => return "wood",
		6 => return "sugar",
	}
}
```

compiler는 `switch must handle all possibilities`라고 알려 줍니다. `years_married`가 16bit 정수이니 6만 4천 가지 경우를 모두 처리해야 할까요? 그렇긴 하지만 다행히 `else`가 있습니다.

```zig
// ...
6 => return "sugar",
else => return "no more gifts for you",
```

여러 경우를 묶거나 범위를 쓸 수도 있고, 복잡한 경우에는 block을 쓸 수도 있습니다.

```zig
fn arrivalTimeDesc(minutes: u16, is_late: bool) []const u8 {
	switch (minutes) {
		0 => return "arrived",
		1, 2 => return "soon",
		3...5 => return "no more than 5 minutes",
		else => {
			if (!is_late) {
				return "sorry, it'll be a while";
			}
			// todo, 뭔가 크게 잘못됐습니다
			return "never";
		},
	}
}
```

`switch`는 여러모로 쓸모 있지만, 모든 경우를 다루게 하는 성질은 열거형과 함께 쓸 때 진가를 발휘합니다. 열거형은 곧 다룹니다.

Zig의 `for` loop는 배열, slice, 범위를 순회할 때 씁니다. 예를 들어 배열에 어떤 값이 있는지 확인하려면 다음과 같이 작성할 수 있습니다.

```zig
fn contains(haystack: []const u32, needle: u32) bool {
	for (haystack) |value| {
		if (needle == value) {
			return true;
		}
	}
	return false;
}
```

길이가 같기만 하면 `for` loop로 여러 sequence를 한꺼번에 순회할 수도 있습니다. 앞에서 `std.mem.eql` 함수를 썼는데, 그 구현은 (거의) 다음과 같습니다.

```zig
pub fn eql(comptime T: type, a: []const T, b: []const T) bool {
	// 길이가 다르면 같을 수 없습니다
	if (a.len != b.len) return false;

	for (a, b) |a_elem, b_elem| {
		if (a_elem != b_elem) return false;
	}

	return true;
}
```

맨 앞의 `if` 검사는 단순한 성능 최적화가 아니라 꼭 필요한 안전장치입니다. 이 검사를 빼고 길이가 다른 인수를 넘기면 runtime panic이 발생합니다. message는 `for loop over objects with non-equal lengths`입니다.

`for` loop로 범위를 순회할 수도 있습니다.

```zig
for (0..10) |i| {
	std.debug.print("{d}\n", .{i});
}
```

> `switch`의 범위는 `3...6`처럼 점을 세 개 썼는데 여기서는 `0..10`처럼 두 개를 썼습니다. `switch`의 범위는 양 끝 숫자를 모두 포함하지만 `for`의 범위는 상한을 포함하지 않기 때문입니다.

범위는 하나 이상의 sequence와 함께 쓸 때 특히 빛납니다.

```zig
fn indexOf(haystack: []const u32, needle: u32) ?usize {
	for (haystack, 0..) |value, i| {
		if (needle == value) {
			return i;
		}
	}
	return null;
}
```

> null이 될 수 있는 type을 살짝 엿보았습니다.

범위의 끝은 `haystack`의 길이에서 추론됩니다. 굳이 사서 고생하고 싶다면 `0..haystack.len`이라고 써도 됩니다. `for` loop는 더 일반적인 `init; compare; step` 형태를 지원하지 않습니다. 그럴 때는 `while`을 씁니다.

`while`은 `while (condition) { }` 형태로 더 단순해서 반복을 더 세밀하게 제어할 수 있습니다. 예를 들어 문자열에 escape sequence가 몇 개 있는지 셀 때는 `\`를 두 번 세지 않도록 반복 변수를 2만큼 증가시켜야 합니다.

```zig
var escape_count: usize = 0;
{
	var i: usize = 0;
	while (i < src.len) {
		// backslash는 escape 문자이므로 backslash 자체도
		// backslash로 escape해야 합니다.
		if (src[i] == '\\') {
			i += 2;
			escape_count += 1;
		} else {
			i += 1;
		}
	}
}
```

임시 변수 `i`와 `while` loop를 별도의 block으로 감쌌습니다. 이렇게 하면 `i`의 scope가 좁아집니다. 이런 block은 쓸모가 있지만 여기서는 좀 과한 듯합니다. 그래도 전통적인 `for(init; compare; step)` loop와 가장 비슷한 Zig code가 이 예제입니다.

`while`에는 조건이 거짓일 때 실행되는 `else` 절을 붙일 수 있습니다. 매 반복이 끝난 뒤 실행할 문장을 지정할 수도 있으며, `;`로 구분해 여러 문장을 쓸 수 있습니다. `for`가 여러 sequence를 지원하기 전에는 이 기능을 흔히 썼습니다. 위 code는 다음과 같이 쓸 수 있습니다.

```zig
var i: usize = 0;
var escape_count: usize = 0;

//                  이 부분
while (i < src.len) : (i += 1) {
	if (src[i] == '\\') {
		// 여기서 +1, 위에서 +1 == +2
		i += 1;
		escape_count += 1;
	}
}
```

가장 안쪽 loop를 빠져나가는 `break`와 다음 반복으로 넘어가는 `continue`도 지원합니다.

block에는 label을 붙일 수 있고, `break`와 `continue`는 특정 label을 대상으로 지정할 수 있습니다. 억지스럽지만 예를 들면 다음과 같습니다.

```zig
outer: for (1..10) |i| {
	for (i..10) |j| {
		if (i * j > (i+i + j+j)) continue :outer;
		std.debug.print("{d} + {d} >= {d} * {d}\n", .{i+i, j+j, i, j});
	}
}
```

`break`에는 block에서 값을 반환하는 재미있는 기능도 있습니다.

```zig
const personality_analysis = blk: {
	if (tea_vote > coffee_vote) break :blk "sane";
	if (tea_vote == coffee_vote) break :blk "whatever";
	break :blk "dangerous";
};
```

이런 block은 semicolon으로 끝내야 합니다.

나중에 tagged union, error union, optional type을 살펴보면서 이 제어 흐름 구조로 또 무엇을 할 수 있는지 알아보겠습니다.

## 열거형

열거형(enum)은 정수 상수에 label을 붙인 것입니다. 구조체와 비슷하게 정의합니다.

```zig
// "pub"을 붙일 수도 있습니다
const Status = enum {
	ok,
	bad,
	unknown,
};
```

구조체처럼 다른 정의를 담을 수 있으며 함수도 넣을 수 있습니다. 함수가 그 열거형을 매개변수로 받아도 되고 받지 않아도 됩니다.

```zig
const Stage = enum {
	validate,
	awaiting_confirmation,
	confirmed,
	err,

	fn isComplete(self: Stage) bool {
		return self == .confirmed or self == .err;
	}
};
```

> 열거형 값을 문자열로 얻고 싶다면 내장 함수 `@tagName(enum)`을 쓰면 됩니다.

대입할 변수의 type이나 반환 type이 있으면 `.{...}` 표기로 구조체 type을 추론하게 할 수 있었습니다. 위 code에서는 `Stage` type인 `self`와 비교한다는 점을 근거로 열거형 type을 추론합니다. `return self == Stage.confirmed or self == Stage.err;`처럼 명시해도 됩니다. 하지만 열거형을 다룰 때는 이처럼 type을 생략한 `.$value` 표기를 자주 보게 됩니다. 이것을 **열거형 literal**(enum literal)이라고 합니다.

`switch`는 모든 경우를 다루어야 하므로 열거형과 잘 어울립니다. 가능한 모든 경우를 처리했는지 확인해 주기 때문입니다. 다만 `switch`의 `else` 절을 쓸 때는 조심해야 합니다. 나중에 새로 추가한 열거형 값도 `else`에 걸리는데, 원하는 동작일 수도 있고 아닐 수도 있습니다.

## Tagged Unions

union은 값이 가질 수 있는 type의 집합을 정의합니다. 예를 들어 다음 `Number` union은 `integer`, `float`, `nan`(숫자가 아님) 중 하나가 될 수 있습니다.

```zig
const std = @import("std");

pub fn main() void {
	const n = Number{.int = 32};
	std.debug.print("{d}\n", .{n.int});
}

const Number = union {
	int: i64,
	float: f64,
	nan: void,
};
```

union은 한 번에 한 field만 설정할 수 있고, 설정하지 않은 field에 접근하면 error가 납니다. `int` field를 설정했으니 `n.float`에 접근하려고 하면 error가 납니다. field 중 `nan`은 type이 `void`입니다. 이 field의 값은 어떻게 설정할까요? `{}`를 쓰면 됩니다.

```zig
const n = Number{.nan = {}};
```

union의 어려운 점은 어느 field가 설정됐는지 알아야 한다는 것입니다. 여기서 tagged union이 등장합니다. tagged union은 열거형과 union을 합친 것으로 switch 문에 쓸 수 있습니다. 다음 예제를 봅시다.

```zig
pub fn main() void {
	const ts = Timestamp{.unix = 1693278411};
	std.debug.print("{d}\n", .{ts.seconds()});
}

const TimestampType = enum {
	unix,
	datetime,
};

const Timestamp = union(TimestampType) {
	unix: i32,
	datetime: DateTime,

	const DateTime = struct {
		year: u16,
		month: u8,
		day: u8,
		hour: u8,
		minute: u8,
		second: u8,
	};

	fn seconds(self: Timestamp) u16 {
		switch (self) {
			.datetime => |dt| return dt.second,
			.unix => |ts| {
				const seconds_since_midnight: i32 = @rem(ts, 86400);
				return @intCast(@rem(seconds_since_midnight, 60));
			},
		}
	}
};
```

`switch`의 각 경우가 해당 field의 값을 그 type 그대로 capture한다는 점에 주목하세요. 즉, `dt`는 `Timestamp.DateTime`이고 `ts`는 `i32`입니다. 다른 type 안에 중첩된 구조체도 여기서 처음 나왔습니다. `DateTime`은 union 밖에서 정의해도 됩니다. 새로운 내장 함수도 두 개 등장합니다. `@rem`은 나머지를 구하고, `@intCast`는 결과를 `u16`으로 변환합니다(값을 반환하고 있으므로 `@intCast`는 함수의 반환 type을 보고 `u16`이 필요하다고 추론합니다).

위 예제에서 볼 수 있듯이 tagged union은 interface와 비슷하게 쓸 수 있습니다. 단, 가능한 구현을 모두 미리 알고 tagged union에 넣어 둘 수 있어야 합니다.

마지막으로 tagged union의 열거형 type은 추론하게 할 수 있습니다. `TimestampType`을 정의하는 대신 다음과 같이 쓸 수도 있습니다.

```zig
const Timestamp = union(enum) {
	unix: i32,
	datetime: DateTime,

	...
```

그러면 Zig가 union의 field를 바탕으로 열거형을 암묵적으로 만들어 줍니다.

## Optional

type 앞에 물음표 `?`를 붙이면 어떤 값이든 optional로 선언할 수 있습니다. optional type의 값은 `null`이거나 정의한 type의 값입니다.

```zig
var home: ?[]const u8 = null;
var name: ?[]const u8 = "Leto";
```

type을 명시해야 하는 이유는 분명합니다. 그냥 `const name = "Leto";`라고 했다면 optional이 아닌 `[]const u8`로 추론됐을 것입니다.

optional type 안의 값에 접근할 때는 `.?`를 씁니다.

```zig
std.debug.print("{s}\n", .{name.?});
```

하지만 null에 `.?`를 쓰면 runtime panic이 발생합니다. `if` 문을 쓰면 optional을 안전하게 풀 수 있습니다.

```zig
if (home) |h| {
	// h는 []const u8입니다
	// home 값이 있습니다
} else {
	// home 값이 없습니다
}
```

`orelse`는 optional을 풀거나, 값이 없으면 code를 실행합니다. 흔히 기본값을 지정하거나 함수에서 반환할 때 씁니다.

```zig
const h = home orelse "unknown";
// 또는

// 함수에서 빠져나갑니다
const h = home orelse return;
```

`orelse`에 block을 붙여 더 복잡한 logic을 실행할 수도 있습니다. optional type은 `while`과도 잘 맞물려서 iterator를 만들 때 자주 씁니다. iterator를 직접 구현하지는 않겠지만, 다음 가상 code를 보면 감이 올 것입니다.

```zig
while (rows.next()) |row| {
	// row로 무언가를 합니다
}
```

## undefined

지금까지 본 변수는 모두 적절한 값으로 초기화했습니다. 하지만 변수를 선언할 때 값을 모르는 경우도 있습니다. optional도 한 가지 방법이지만 늘 적절하지는 않습니다. 이럴 때는 변수를 `undefined`로 설정해 초기화하지 않은 채로 둘 수 있습니다.

이런 방식은 함수가 채워 줄 배열을 만들 때 흔히 씁니다.

```zig
var buf: [20]u8 = undefined;
const msg = try std.mem.print(&buf, "over: {d}!\n", .{power_level});
std.debug.print("{s}\n" , .{msg});
```

위 code는 20byte짜리 배열을 만들지만 그 memory를 초기화하지는 않습니다.

> `std.mem.print`는 Zig 0.17에서 새로 생긴 이름입니다. 예전 이름인 `std.fmt.bufPrint`도 아직 쓸 수 있지만 폐기 예정(deprecated)입니다.

## Errors

Zig의 error 처리 기능은 단순하고 실용적입니다. 모든 것은 error 집합(error set)에서 시작합니다. error 집합은 열거형과 생김새도 동작도 비슷합니다.

```zig
// 1부의 구조체처럼 OpenError에도 "pub"을 붙이면
// 정의한 file 밖에서 접근할 수 있습니다
const OpenError = error {
	AccessDenied,
	NotFound,
};
```

이제 `main`을 비롯한 함수에서 이 error를 반환할 수 있습니다.

```zig
pub fn main() void {
	return OpenError.AccessDenied;
}

const OpenError = error {
	AccessDenied,
	NotFound,
};
```

이 code를 실행하면 `expected type 'void', found 'error{AccessDenied,NotFound}'`라는 error가 납니다. 당연한 일입니다. `main`의 반환 type을 `void`로 정의해 놓고 무언가를 반환했으니까요(error이긴 해도 `void`는 아닙니다). 이 문제를 해결하려면 함수의 반환 type을 바꿔야 합니다.

```zig
pub fn main() OpenError!void {
	return OpenError.AccessDenied;
}
```

이것을 error union type이라고 합니다. 함수가 `OpenError` error 또는 `void`(아무것도 아님)를 반환할 수 있다는 뜻입니다. 지금까지는 모든 것을 명시했습니다. 함수가 반환할 수 있는 error의 집합을 만들고, 그 error 집합을 함수의 반환 type인 error union에 썼습니다. 하지만 Zig는 error와 관련해 몇 가지 깔끔한 재주를 숨기고 있습니다. 첫째, error union을 `error 집합!반환 type`으로 쓰는 대신 `!반환 type`으로 쓰면 Zig가 error 집합을 추론합니다. 그래서 `main`을 다음과 같이 정의할 수 있고, 아마 실제로도 이렇게 쓸 것입니다.

```zig
pub fn main() !void
```

둘째, Zig는 error 집합을 암묵적으로 만들어 줄 수 있습니다. error 집합을 직접 만드는 대신 다음과 같이 쓸 수 있습니다.

```zig
pub fn main() !void {
	return error.AccessDenied;
}
```

모든 것을 명시한 방식과 암묵적인 방식이 완전히 같지는 않습니다. 예를 들어 암묵적인 error 집합을 쓰는 함수를 참조하려면 특별한 `anyerror` type을 써야 합니다. library 개발자라면 code가 곧 문서가 된다는 점에서 명시적인 방식에 장점을 느낄 수도 있습니다. 그래도 저는 암묵적인 error 집합과 추론된 error union 모두 실용적이라고 생각하며, 둘 다 많이 씁니다.

error union의 진짜 가치는 언어에 내장된 `catch`와 `try`에 있습니다. error union을 반환하는 함수를 호출할 때는 `catch` 절을 붙일 수 있습니다. 가령 HTTP server library에 이런 code가 있을 수 있습니다.

```zig
action(req, res) catch |err| {
	if (err == error.BrokenPipe or err == error.ConnectionResetByPeer) {
		return;
	} else if (err == error.BodyTooBig) {
		res.status = 431;
		res.body = "Request body is too big";
	} else {
		res.status = 500;
		res.body = "Internal Server Error";
		// todo: err를 log로 남기기
	}
};
```

`switch`를 쓰는 쪽이 더 Zig답습니다.

```zig
action(req, res) catch |err| switch (err) {
	error.BrokenPipe, error.ConnectionResetByPeer => return,
	error.BodyTooBig => {
		res.status = 431;
		res.body = "Request body is too big";
	},
	else => {
		res.status = 500;
		res.body = "Internal Server Error";
	}
};
```

꽤 근사하지만, 솔직히 `catch`에서 가장 많이 하게 될 일은 error를 호출한 쪽으로 다시 넘기는 것입니다.

```zig
action(req, res) catch |err| return err;
```

워낙 흔한 일이라 `try`가 바로 이 일을 합니다. 위 code 대신 다음과 같이 씁니다.

```zig
try action(req, res);
```

**error는 반드시 처리해야 하므로** `try`가 특히 유용합니다. 대개는 `try`나 `catch`로 처리하게 될 것입니다.

> Go 개발자라면 `if err != nil { return err }`보다 `try`가 typing할 글자 수가 적다는 점을 알아챘을 것입니다.

대부분은 `try`와 `catch`를 쓰겠지만, optional type과 마찬가지로 `if`와 `while`도 error union을 지원합니다. `while`에서는 조건이 error를 반환하면 `else` 절이 실행됩니다.

모든 error를 담을 수 있는 `anyerror`라는 특별한 type도 있습니다. 함수의 반환 type을 `!TYPE` 대신 `anyerror!TYPE`으로 정의할 수도 있지만 둘은 같지 않습니다. 추론된 error 집합은 함수가 반환할 수 있는 error를 바탕으로 만들어집니다. 반면 `anyerror`는 전역 error 집합으로, program에 있는 모든 error 집합의 상위 집합입니다. 따라서 함수 signature에 `anyerror`를 쓰면 실제로는 반환하지 않는 error까지 반환할 수 있다고 알리는 셈이 되기 쉽습니다. `anyerror`는 어떤 error든 다룰 수 있는 함수 매개변수나 구조체 field에 씁니다(logging library를 떠올려 보세요).

함수가 optional type의 error union을 반환하는 일도 드물지 않습니다. error 집합을 추론하게 하면 다음과 같은 모습입니다.

```zig
// 마지막으로 저장한 game을 불러옵니다
pub fn loadLast() !?Save {
	// TODO
	return null;
}
```

이런 함수를 쓰는 방법은 여러 가지지만, 가장 간결한 방법은 `try`로 error를 풀고 `orelse`로 optional을 푸는 것입니다. 실제로 동작하는 뼈대 code는 다음과 같습니다.

```zig
const std = @import("std");

pub fn main() !void {
	// 이 줄에 주목하세요
	const save = (try Save.loadLast()) orelse Save.blank();
	std.debug.print("{any}\n", .{save});
}

pub const Save = struct {
	lives: u8,
	level: u16,

	pub fn loadLast() !?Save {
		//todo
		return null;
	}

	pub fn blank() Save {
		return .{
			.lives = 3,
			.level = 1,
		};
	}
};
```

---

Zig는 여기서 본 것보다 더 깊고, 일부 기능은 훨씬 많은 일을 할 수 있습니다. 그래도 1부와 2부에서 살펴본 내용은 언어의 상당 부분을 차지합니다. 앞으로 문법에 지나치게 신경 쓰지 않고 더 복잡한 주제를 살펴볼 수 있는 토대가 되어 줄 것입니다.
