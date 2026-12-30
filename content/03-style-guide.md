---
title: Style Guide
order: 3
source: https://www.openmymind.net/learning_zig/style_guide/
---

이 짧은 장에서는 compiler가 강제하는 coding 규칙 두 가지와 표준 library의 명명 규칙을 다룹니다.

## 사용하지 않는 변수

Zig는 사용하지 않는 변수를 허용하지 않습니다. 다음 code에서는 compile error가 두 개 납니다.

```zig
const std = @import("std");

pub fn main() void {
	const sum = add(8999, 2);
}

fn add(a: i64, b: i64) i64 {
	// a + b가 아니라 a + a라는 점에 주목하세요
	return a + a;
}
```

첫 번째 error는 `sum`이 사용하지 않는 지역 상수(`unused local constant`)라서 나고, 두 번째 error는 `b`가 사용하지 않는 함수 매개변수(`unused function parameter`)라서 납니다. 이 code에서는 둘 다 명백한 bug입니다. 하지만 변수나 함수 매개변수를 사용하지 않을 만한 정당한 이유가 있을 수도 있습니다. 그럴 때는 변수를 밑줄(`_`)에 대입하면 됩니다.

```zig
const std = @import("std");

pub fn main() void {
	_ = add(8999, 2);

	// 또는

	const sum = add(8999, 2);
	_ = sum;
}

fn add(a: i64, b: i64) i64 {
	_ = b;
	return a + a;
}
```

`_ = b;`라고 쓰는 대신 함수 매개변수의 이름을 `_`로 지을 수도 있습니다. 다만 제 생각에는 이렇게 하면 읽는 사람이 사용하지 않는 매개변수가 무엇인지 추측해야 합니다.

```zig
fn add(a: i64, _: i64) i64 {
```

`std`도 사용하지 않았는데 error가 나지 않는다는 점에 주목하세요. 언젠가는 이것도 compile error로 처리할 것으로 보입니다.

## Shadowing

Zig에서는 같은 이름을 써서 한 식별자가 다른 식별자를 "가리는" 것을 허용하지 않습니다. `Reader`에서 data를 읽는 다음 code는 유효하지 않습니다.

```zig
fn read(r: *std.Io.Reader) !void {
	var buf: [512]u8 = undefined;
	const read = try r.readSliceShort(&buf);
	const data = buf[0..read];
	// ....
}
```

`read` 변수가 함수 이름을 가리기(shadow) 때문입니다. 저는 이 규칙을 좋아하지 않습니다. 개발자가 의미 없는 짧은 이름을 쓰게 되기 쉽기 때문입니다. 예를 들어 저라면 이 code를 compile하려고 `read`를 `n`으로 바꿀 것입니다. 가장 읽기 좋은 이름을 고르는 일은 개발자에게 맡기는 편이 훨씬 낫다고 생각합니다.

## 명명 규칙

compiler가 강제하는 규칙 말고는 당연히 원하는 명명 규칙을 따라도 됩니다. 하지만 Zig의 명명 규칙을 알아 두면 도움이 됩니다. 표준 library부터 third-party library까지 앞으로 접할 code 대부분이 이 규칙을 따르기 때문입니다.

Zig source code는 공백 4칸으로 들여씁니다.

함수 이름은 camelCase, 변수는 snake_case, type은 PascalCase로 씁니다. 이 세 규칙이 만나는 지점이 재미있습니다. type을 참조하는 변수나 type을 반환하는 함수는 type의 규칙을 따라 PascalCase로 씁니다. 눈치채지 못했을 수도 있지만 이미 본 적이 있습니다.

```zig
std.debug.print("{any}\n", .{@TypeOf(.{.year = 2023, .month = 8})});
```

앞에서 `@import`, `@rem`, `@intCast` 같은 내장 함수도 보았습니다. 함수이므로 camelCase입니다. `@TypeOf`도 내장 함수인데 왜 PascalCase일까요? type을 반환해서 type의 명명 규칙을 따르기 때문입니다. `@TypeOf`의 결과를 변수에 대입한다면, Zig의 명명 규칙에 따라 그 변수도 PascalCase여야 합니다.

```zig
const T = @TypeOf(3);
std.debug.print("{any}\n", .{T});
```

---

`zig` 실행 file에는 `fmt` 명령이 있습니다. file이나 directory를 지정하면 Zig의 자체 style guide에 맞춰 file을 정리해 줍니다. 다만 모든 것을 바로잡지는 않습니다. 예를 들어 들여쓰기와 중괄호 위치는 조정하지만 식별자의 대소문자는 바꾸지 않습니다.
