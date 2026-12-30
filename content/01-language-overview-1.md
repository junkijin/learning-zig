---
title: 언어 개요 1부
order: 1
source: https://www.openmymind.net/learning_zig/language_overview_1/
---

Zig는 strongly typed compiled 언어입니다. generic을 지원하고, 강력한 compile time metaprogramming 기능을 갖췄으며, garbage collector는 **없습니다**. Zig를 C의 현대적인 대안으로 보는 사람도 많습니다. 그래서인지 문법도 C와 비슷합니다. 문장은 semicolon으로 끝나고 block은 중괄호로 감쌉니다.

Zig code는 이렇게 생겼습니다.

```zig
const std = @import("std");

// `main`이 `pub`(공개)이 아니면 이 code는 compile되지 않습니다
pub fn main() void {
	const user = User{
		.power = 9001,
		.name = "Goku",
	};

	std.debug.print("{s}'s power is {d}\n", .{user.name, user.power});
}

pub const User = struct {
	power: u64,
	name: []const u8,
};
```

위 code를 `learning.zig`로 저장하고 `zig run learning.zig`를 실행하면 `Goku's power is 9001`이 출력됩니다.

Zig를 처음 보더라도 대강 따라올 수 있을 만큼 간단한 예제입니다. 그래도 한 줄씩 차근차근 살펴보겠습니다.

> Zig를 아직 설치하지 않았다면 [Zig 설치하기](./index.md#zig-설치하기)를 먼저 보세요.

## Importing

표준 library나 외부 library 없이 file 하나로만 작성하는 program은 거의 없습니다. 우리의 첫 program도 예외가 아니어서, 결과를 출력하는 데 Zig의 표준 library를 씁니다. Zig의 import system은 단순합니다. `@import` 함수와, code를 현재 file 밖에서도 접근할 수 있게 해 주는 `pub` keyword가 전부입니다.

> `@`로 시작하는 함수는 내장(builtin) 함수입니다. 표준 library가 아니라 compiler가 제공합니다.

module은 이름을 지정해 import합니다. Zig의 표준 library는 "std"라는 이름으로 쓸 수 있습니다. 특정 file을 import할 때는 import하는 file을 기준으로 한 상대 경로를 씁니다. 예를 들어 `User` 구조체를 `models/user.zig`라는 별도 file로 옮겼다고 해 봅시다.

```zig
// models/user.zig
pub const User = struct {
	power: u64,
	name: []const u8,
};
```

그러면 이렇게 import합니다.

```zig
// main.zig
const User = @import("models/user.zig").User;
```

> `User` 구조체에 `pub`을 붙이지 않았다면 `'User' is not marked 'pub'`이라는 error가 납니다.

`models/user.zig`에서 여러 개를 내보낼 수도 있습니다. 가령 상수도 함께 내보내 봅시다.

```zig
// models/user.zig
pub const MAX_POWER = 100_000;

pub const User = struct {
	power: u64,
	name: []const u8,
};
```

이때는 다음과 같이 둘 다 import할 수 있습니다.

```zig
const user = @import("models/user.zig");
const User = user.User;
const MAX_POWER = user.MAX_POWER;
```

여기까지 읽고 나면 궁금증이 풀리기는커녕 더 늘었을지도 모릅니다. 위 code에서 `user`는 무엇일까요? 아직 다루지는 않았지만 `const` 대신 `var`를 쓰면 어떻게 될까요? third-party library는 어떻게 쓰는지 궁금할 수도 있습니다. 모두 좋은 질문이지만, 답하려면 Zig를 좀 더 알아야 합니다. 지금은 표준 library를 import하는 법, 다른 file을 import하는 법, 정의를 내보내는 법을 배운 것으로 만족합시다.

## 주석

예제의 다음 줄은 주석입니다.

```zig
// `main`이 `pub`(공개)이 아니면 이 code는 compile되지 않습니다
```

Zig에는 C의 `/* ... */` 같은 여러 줄 주석이 없습니다.

주석을 바탕으로 문서를 자동 생성하는 기능도 있습니다. Zig의 [표준 library 문서](https://ziglang.org/documentation/0.17.1/std/)가 바로 이 기능으로 만든 것입니다. `//!`는 최상위 문서 주석이라고 하며 file 맨 위에 쓸 수 있습니다. slash 세 개(`///`)로 시작하는 문서 주석은 선언 앞처럼 정해진 자리에만 쓸 수 있습니다. 두 문서 주석 모두 엉뚱한 자리에 쓰면 compile error가 납니다.

## 함수

다음 줄에서는 `main` 함수가 시작됩니다.

```zig
pub fn main() void
```

모든 실행 file에는 `main`이라는 함수가 있어야 합니다. program의 진입점이기 때문입니다. `main`의 이름을 `doIt` 같은 것으로 바꾸고 `zig run learning.zig`를 실행하면 `root source file struct 'learning' has no member named 'main'`이라는 error가 납니다.

> 옮긴이: macOS의 Zig 0.17.1에서는 이 message 대신 표준 library의 `start.zig`를 가리키는 엉뚱한 error가 나옵니다. 원인은 똑같이 `main`이 없는 것입니다.

program의 진입점이라는 특별한 역할을 빼고 보면 `main`은 아주 기본적인 함수입니다. 매개변수도 없고 아무것도 반환하지 않습니다. 즉, 반환 type이 `void`입니다. 다음은 **조금** 더 흥미로운 예입니다.

```zig
const std = @import("std");

pub fn main() void {
	const sum = add(8999, 2);
	std.debug.print("8999 + 2 = {d}\n", .{sum});
}

fn add(a: i64, b: i64) i64 {
	return a + b;
}
```

C나 C++ programmer라면 Zig에 전방 선언이 필요 없다는 점을 알아챘을 것입니다. `add`를 정의하기도 **전에** 호출하고 있으니까요.

다음으로 볼 것은 64bit 부호 있는 정수인 `i64` type입니다. 숫자 type에는 이 밖에도 `u8`, `i8`, `u16`, `i16`, `u32`, `i32`, `u47`, `i47`, `u64`, `i64`, `f32`, `f64` 등이 있습니다. `u47`과 `i47`은 여러분이 졸고 있지 않은지 시험하려고 넣은 것이 아닙니다. Zig는 임의 bit 폭의 정수를 지원합니다. 자주 쓸 일은 없겠지만 요긴할 때가 있습니다. 반면 `usize`는 **자주** 쓰게 될 type입니다. pointer와 크기가 같은 부호 없는 정수로, 보통 무언가의 길이나 크기를 나타낼 때 씁니다.

> Zig는 `f32`와 `f64` 외에 `f16`, `f80`, `f128` 부동소수점 type도 지원합니다.

딱히 그럴 이유는 없지만, `add`의 구현을 다음과 같이 바꿔 봅시다.

```zig
fn add(a: i64, b: i64) i64 {
	a += b;
	return a;
}
```

그러면 `a += b;`에서 `cannot assign to constant`라는 error가 납니다. 여기서 배울 중요한 사실은 함수 매개변수가 상수라는 것입니다. 나중에 더 자세히 다루겠습니다.

가독성을 위해 Zig는 함수 overloading을 지원하지 않습니다. 즉, 매개변수의 type이나 개수만 다르게 해서 같은 이름의 함수를 여러 개 정의할 수 없습니다. 함수에 대해서는 일단 이 정도만 알면 됩니다.

## 구조체

다음 줄에서는 `User`를 만듭니다. `User`는 예제 끝부분에서 정의한 type입니다. 정의는 다음과 같습니다.

```zig
pub const User = struct {
	power: u64,
	name: []const u8,
};
```

> 이 program은 file이 하나뿐이고 `User`도 그 file 안에서만 쓰이므로 사실 `pub`을 붙일 필요가 없었습니다. 하지만 그랬다면 선언을 다른 file에 공개하는 방법을 볼 수 없었겠죠.

구조체 field는 쉼표로 끝나며 기본값을 지정할 수 있습니다.

```zig
pub const User = struct {
	power: u64 = 0,
	name: []const u8,
};
```

구조체를 만들 때는 **모든** field에 값이 있어야 합니다. 예를 들어 `power`에 기본값이 없던 원래 정의에서 다음과 같이 쓰면 `missing struct field: power`라는 error가 납니다.

```zig
const user = User{.name = "Goku"};
```

하지만 기본값을 지정했으니 이제 위 code는 문제없이 compile됩니다.

구조체에는 method를 둘 수도 있고, 다른 구조체를 비롯한 선언을 담을 수도 있습니다. 심지어 field가 하나도 없어도 되는데, 이때는 namespace에 가깝습니다.

```zig
pub const User = struct {
	power: u64 = 0,
	name: []const u8,

	pub const SUPER_POWER = 9000;

	pub fn diagnose(user: User) void {
		if (user.power >= SUPER_POWER) {
			std.debug.print("it's over {d}!!!", .{SUPER_POWER});
		}
	}
};
```

method는 점(`.`) 문법으로 호출할 수 있는 일반 함수일 뿐입니다. 다음 두 가지 방식 모두 동작합니다.

```zig
// user의 diagnose를 호출합니다
user.diagnose();

// 위 code는 다음 code의 문법 설탕입니다
User.diagnose(user);
```

대개는 점 문법을 쓰겠지만, method가 일반 함수에 문법 설탕을 입힌 것이라는 사실이 도움이 될 때도 있습니다.

> `if` 문은 우리가 처음 만난 제어 흐름입니다. 꽤 직관적이죠? 다음 장에서 더 자세히 살펴보겠습니다.

`diagnose`는 `User` type 안에 정의되어 있고 첫 번째 매개변수로 `User`를 받습니다. 그래서 점 문법으로 호출할 수 있습니다. 하지만 구조체 안의 함수가 **꼭** 이 형태를 따라야 하는 것은 아닙니다. 흔한 예가 구조체를 초기화하는 `init` 함수입니다.

```zig
pub const User = struct {
	power: u64 = 0,
	name: []const u8,

	pub fn init(name: []const u8, power: u64) User {
		return User{
			.name = name,
			.power = power,
		};
	}
}
```

`init`이라는 이름은 관례일 뿐이며, 경우에 따라 `open` 같은 다른 이름이 더 어울릴 수도 있습니다. 저처럼 C++ programmer가 아니라면 field를 초기화하는 `.$field = $value,` 문법이 조금 낯설겠지만 금방 익숙해질 것입니다.

"Goku"를 만들 때 `user` 변수를 `const`로 선언했습니다.

```zig
const user = User{
	.power = 9001,
	.name = "Goku",
};
```

따라서 `user`를 수정할 수 없습니다. 변수를 수정하려면 `var`로 선언해야 합니다. 또 `user`의 type이 대입한 값에서 추론된다는 점도 눈치챘을지 모르겠습니다. type을 명시할 수도 있습니다.

```zig
const user: User = User{
	.power = 9001,
	.name = "Goku",
};
```

변수의 type을 꼭 명시해야 하는 경우도 있지만, 대개는 명시하지 않는 편이 읽기 좋습니다. type 추론은 반대 방향으로도 동작합니다. 다음 code는 앞의 두 code와 같습니다.

```zig
const user: User = .{
	.power = 9001,
	.name = "Goku",
};
```

다만 이렇게 쓰는 경우는 드뭅니다. 이 문법은 함수에서 구조체를 반환할 때 더 흔히 볼 수 있습니다. 함수의 반환 type에서 type을 추론할 수 있기 때문입니다. 앞의 `init` 함수는 보통 다음과 같이 작성합니다.

```zig
pub fn init(name: []const u8, power: u64) User {
	// return User{...} 대신
	return .{
		.name = name,
		.power = power,
	};
}
```

지금까지 살펴본 다른 내용처럼 구조체도 나중에 언어의 다른 부분을 이야기할 때 다시 다룹니다. 그래도 구조체는 대체로 단순합니다.

## 배열과 slice

code의 마지막 줄은 대충 넘어갈 수도 있습니다. 하지만 이 짧은 예제에 `"Goku"`와 `"{s}'s power is {d}\n"`이라는 문자열이 두 개나 있으니, Zig의 문자열이 궁금할 만합니다. 문자열을 잘 이해하려면 먼저 배열과 slice를 알아야 합니다.

배열은 크기가 고정되어 있고 길이를 compile time에 알 수 있습니다. 길이는 type의 일부입니다. 그래서 부호 있는 정수 4개짜리 배열인 `[4]i32`와 5개짜리 배열인 `[5]i32`는 서로 다른 type입니다.

배열의 길이는 초기화할 때 추론하게 할 수 있습니다. 다음 code에서 세 변수는 모두 `[5]i32` type입니다.

```zig
const a = [5]i32{1, 2, 3, 4, 5};

// 이 .{...} 문법은 구조체에서 이미 보았습니다
// 배열에도 쓸 수 있습니다
const b: [5]i32 = .{1, 2, 3, 4, 5};

// _를 쓰면 compiler가 길이를 추론합니다
const c = [_]i32{1, 2, 3, 4, 5};
```

반면 slice는 배열을 가리키는 pointer에 길이를 더한 것입니다. 이 길이는 runtime에 정해집니다. pointer는 나중에 다루기로 하고, 일단 slice는 배열을 들여다보는 view라고 생각하면 됩니다.

> Go에 익숙하다면 Zig의 slice가 조금 다르다는 점을 알아챘을 것입니다. Zig의 slice에는 용량(capacity)이 **없고** pointer와 길이만 있습니다.

다음 code를 봅시다.

```zig
const a = [_]i32{1, 2, 3, 4, 5};
const b = a[1..4];
```

`b`가 길이 3에 `a`를 가리키는 pointer를 가진 slice라고 말할 수 있으면 좋겠습니다. 하지만 배열을 "자를" 때 쓴 `1`과 `4`가 compile time에 알려진 값이라서 길이인 `3`도 compile time에 알 수 있습니다. Zig는 이것을 모두 알아내므로 `b`는 slice가 아니라 길이가 3인 정수 배열을 가리키는 pointer가 됩니다. 정확한 type은 `*const [3]i32`입니다. slice를 보여 주려던 시도가 Zig의 영리함 때문에 실패한 셈입니다.

실제 code에서는 배열보다 slice를 더 많이 쓰게 될 것입니다. 좋든 싫든 program에는 compile time 정보보다 runtime 정보가 더 많기 마련입니다. 이 예제에서 진짜 slice를 얻는 방법에는 쉬운 길과 어려운 길이 있습니다. 쉬운 길은 `b`에 slice type을 명시하는 것입니다.

```zig
const a = [_]i32{1, 2, 3, 4, 5};
const b: []const i32 = a[1..4];
```

(적어도 이런 작은 예제에서) 어려운 길은 범위를 이루는 값 중 하나를 runtime에 정해지게 만드는 것입니다.

```zig
const a = [_]i32{1, 2, 3, 4, 5};

// `end`를 var로 선언했으므로 compile time에 값을 알 수 없습니다
var end: usize = 3;

// 하지만 `var`이므로 값을 변경해야 합니다. 그러지 않으면
// compiler가 `const`로 바꾸라고 고집합니다.
end += 1;

const b = a[1..end];
```

이제 `b`는 제대로 된 slice이며, 정확한 type은 `[]const i32`입니다. slice의 길이는 type에 포함되지 않습니다. 길이는 runtime 속성인데 type은 언제나 compile time에 완전히 정해져야 하기 때문입니다. slice를 만들 때 상한을 생략하면 원본(배열이든 slice든)의 끝까지 자릅니다. `const c = b[2..];`처럼 말입니다.

> 값을 증가시키지 않고 `const end: usize = 4`라고 했다면 `1..end`의 길이를 compile time에 알 수 있어서, `b`는 slice가 아니라 배열을 가리키는 pointer가 됩니다. 저도 조금 헷갈리지만, 자주 겪는 일은 아니고 익히기도 그리 어렵지 않습니다. 이 단계에서는 정말 건너뛰고 싶었는데, 얼버무리지 않고 피할 방법을 찾지 못했습니다.

Zig를 배우면서 type이 아주 많은 것을 말해 준다는 사실을 알게 됐습니다. type은 단순히 정수나 boolean, 심지어 부호 있는 32bit 정수의 배열이라는 것만 알려 주지 않습니다. 다른 중요한 정보도 담고 있습니다. 배열의 길이가 type의 일부라고 이야기했고, const 여부도 type의 일부라는 것을 여러 예제에서 보았습니다. 방금 본 예제에서 `b`의 type은 `[]const i32`입니다. 다음 code로 직접 확인할 수 있습니다.

```zig
const std = @import("std");

pub fn main() void {
	const a = [_]i32{1, 2, 3, 4, 5};
	var end: usize = 4;
	end += 1;
	const b = a[1..end];
	std.debug.print("{any}", .{@TypeOf(b)});
}
```

`b[2] = 5;`처럼 `b`에 값을 쓰려고 하면 `cannot assign to constant`라는 compile error가 납니다. `b`의 type 때문입니다.

이 문제를 해결하려고 다음과 같이 바꾸고 싶을지도 모릅니다.

```zig
// const를 var로 바꿉니다
var b = a[1..end];
```

하지만 같은 error가 납니다. 왜 그럴까요? hint를 드리자면, `b`의 type은 무엇일까요? 더 일반적으로 말해 `b`는 무엇일까요? slice는 길이와 배열(의 일부)을 가리키는 pointer입니다. slice의 type은 언제나 무엇을 잘랐는지에 따라 정해집니다. `b`를 `const`로 선언했든 아니든 `[5]const i32`를 자른 것이므로 `b`의 type은 `[]const i32`일 수밖에 없습니다. `b`에 값을 쓰려면 `a`를 `const`에서 `var`로 바꿔야 합니다.

```zig
const std = @import("std");

pub fn main() void {
	var a = [_]i32{1, 2, 3, 4, 5};
	var end: usize = 3;
	end += 1;
	const b = a[1..end];
	b[2] = 99;
}
```

이제는 slice의 type이 `[]const i32`가 아니라 `[]i32`이므로 잘 동작합니다. `b`는 여전히 `const`인데 왜 되는지 궁금할 만합니다. `b`의 const는 `b` 자체에 대한 것이지 `b`가 가리키는 data에 대한 것이 아닙니다. 썩 좋은 설명인지는 모르겠지만, 저는 다음 code를 보면 차이가 분명해지더군요.

```zig
const std = @import("std");

pub fn main() void {
	var a = [_]i32{1, 2, 3, 4, 5};
	var end: usize = 3;
	end += 1;
	const b = a[1..end];
	b = b[1..];
}
```

이 code는 compile되지 않습니다. compiler가 알려 주듯 상수에는 대입할 수 없기 때문입니다(`cannot assign to constant`). 하지만 `var b = a[1..end];`라고 했다면 `b` 자체가 더는 상수가 아니므로 잘 동작했을 것입니다.

배열과 slice는 언어의 다른 부분을 살펴보면서 더 알아보겠습니다. 그중에서도 문자열을 빼놓을 수 없습니다.

## 문자열

Zig에 `string` type이 있고 아주 훌륭하다고 말할 수 있으면 좋겠지만, 안타깝게도 그런 type은 없고 훌륭하지도 않습니다. 가장 단순하게 말하면 Zig의 문자열은 byte(`u8`)의 sequence, 즉 배열이나 slice입니다. 사실 `name` field의 정의인 `name: []const u8,`에서 이미 보았습니다.

Zig source code 자체가 UTF-8로 encoding되기 때문에 이런 문자열에도 UTF-8 값만 담는 것이 관례입니다. 하지만 어디까지나 관례일 뿐 강제되지는 않습니다. ASCII나 UTF-8 문자열을 나타내는 `[]const u8`과 임의의 binary data를 나타내는 `[]const u8` 사이에는 사실 아무런 차이가 없습니다. type이 같으니 당연한 일입니다.

배열과 slice에서 배운 내용을 떠올리면 `[]const u8`이 상수 byte 배열을 자른 slice라고 짐작할 수 있고, 그 짐작이 맞습니다(byte는 부호 없는 8bit 정수입니다). 그런데 우리 code 어디에서도 배열을 자르지 않았고, 애초에 배열이 있지도 않았습니다. 그저 `user.name`에 "Goku"를 대입했을 뿐입니다. 어떻게 된 일일까요?

source code에 직접 적는 문자열 literal은 compile time에 길이를 알 수 있습니다. compiler는 "Goku"의 길이가 4라는 것을 압니다. 그러니 "Goku"를 `[4]const u8` 같은 배열로 생각하면 거의 맞습니다. 하지만 문자열 literal에는 몇 가지 특별한 성질이 있습니다. binary 안의 특별한 공간에 저장되고, 중복은 제거됩니다. 그래서 문자열 literal을 담은 변수는 이 특별한 위치를 가리키는 pointer가 됩니다. 따라서 "Goku"의 type은 4byte 상수 배열을 가리키는 pointer인 `*const [4]u8`에 더 가깝습니다.

이게 다가 아닙니다. 문자열 literal은 null로 끝납니다. 즉, 끝에 항상 `\0`이 붙습니다. null 종료 문자열은 C와 함께 쓸 때 중요합니다. "Goku"는 memory에 실제로 `{'G', 'o', 'k', 'u', 0}`처럼 들어 있으므로 type이 `*const [5]u8`이라고 생각할 수도 있습니다. 하지만 이렇게 하면 잘해야 모호하고, 심하면 위험합니다(null 종료 문자를 덮어쓸 수 있으니까요). 대신 Zig에는 null 종료 배열을 나타내는 별도 문법이 있습니다. "Goku"의 type은 `*const [4:0]u8`, 즉 null로 끝나는 4byte 배열을 가리키는 pointer입니다. 지금은 문자열 이야기라서 null로 끝나는 byte 배열에 초점을 맞췄지만(C에서 보통 문자열을 이렇게 나타냅니다), 실제 문법은 더 일반적입니다. `[LENGTH:SENTINEL]` 형태이며 "SENTINEL"은 배열 끝에 놓이는 특별한 값입니다. 그래서 어디에 쓸지는 떠오르지 않지만, 다음 code도 완전히 유효합니다.

```zig
const std = @import("std");

pub fn main() void {
	// sentinel 값이 false인 boolean 3개짜리 배열
	const a = [3:false]bool{false, true, false};

	// 이 줄은 더 어려운 내용이라 설명하지 않습니다!
	std.debug.print("{any}\n", .{std.mem.asBytes(&a).*});
}
```

이 code는 `{ 0, 1, 0, 0 }`을 출력합니다.

> 마지막 줄이 꽤 어려운 내용인 데다 설명할 생각도 없어서 이 예제를 넣을지 망설였습니다. 한편으로는 직접 실행할 수 있는 예제이니, 관심이 있다면 이리저리 고쳐 보며 지금까지 이야기한 내용을 더 잘 살펴볼 수 있을 것입니다.

제 설명이 그럭저럭 괜찮았다면 아직 한 가지가 궁금할 것입니다. "Goku"가 `*const [4:0]u8`인데 어떻게 `[]const u8`인 `name`에 대입할 수 있었을까요? 답은 간단합니다. Zig가 type을 알아서 변환(coerce)해 주기 때문입니다. 몇몇 type 사이에서 이런 변환이 일어나는데, 문자열에서 가장 눈에 띕니다. 덕분에 함수의 매개변수나 구조체의 field가 `[]const u8`이면 문자열 literal을 그대로 쓸 수 있습니다. null 종료 문자열은 배열이고 배열의 길이는 이미 알려져 있으므로 이 변환에는 비용이 거의 들지 않습니다. null 종료 문자를 찾으려고 문자열을 훑을 필요가 **없습니다**.

따라서 문자열이라고 하면 보통 `[]const u8`을 뜻합니다. 필요할 때는 null 종료 문자열이라고 분명히 밝히며, 이 문자열은 자동으로 `[]const u8`로 변환될 수 있습니다. 다만 `[]const u8`은 임의의 binary data를 나타낼 때도 쓰인다는 점을 기억하세요. 그래서 Zig에는 고수준 programming 언어가 말하는 문자열 개념이 없습니다. 게다가 Zig의 표준 library에는 아주 기본적인 Unicode module만 있습니다.

물론 실제 program에서는 문자열 대부분(더 일반적으로는 배열 대부분)을 compile time에 알 수 없습니다. 대표적인 예가 사용자 입력입니다. program을 compile하는 시점에는 사용자가 무엇을 입력할지 알 수 없습니다. 이 내용은 memory를 이야기할 때 다시 다루겠습니다. 짧게 답하자면, 이렇게 compile time에 값도 길이도 알 수 없는 data에는 runtime에 memory를 동적으로 할당합니다. 이때 문자열 변수의 type은 여전히 `[]const u8`이고, 동적으로 할당한 memory를 가리키는 slice가 됩니다.

## comptime과 anytype

이제 마지막으로 남은 줄을 볼 차례입니다. 이 한 줄에는 보기보다 훨씬 많은 일이 숨어 있습니다.

```zig
std.debug.print("{s}'s power is {d}\n", .{user.name, user.power});
```

여기서는 가볍게 훑기만 하겠지만, Zig의 강력한 기능 몇 가지를 소개하기에 좋은 기회입니다. 완벽히 익히지는 못하더라도 최소한 이런 기능이 있다는 것은 알아 두는 편이 좋습니다.

첫 번째는 compile time 실행, 즉 `comptime`입니다. Zig metaprogramming의 핵심으로, 이름 그대로 code를 runtime이 아니라 compile time에 실행하는 것입니다. 이 글에서는 `comptime`으로 할 수 있는 일을 겉핥기만 하겠지만, `comptime`은 늘 곁에 있습니다.

위의 code 어디에 compile time 실행이 필요한지 궁금할 수 있습니다. `print` 함수의 정의를 보면 첫 번째 매개변수인 format 문자열을 compile time에 알 수 있어야 합니다.

```zig
// "fmt" 변수 앞의 "comptime"에 주목하세요
pub fn print(comptime fmt: []const u8, args: anytype) void {
```

이유는 `print`가 다른 언어에서는 대개 볼 수 없는 추가 검사를 compile time에 하기 때문입니다. 어떤 검사일까요? format을 `"it's over {d}\n"`으로 바꾸고 인수는 두 개 그대로 두었다고 해 봅시다. 그러면 `unused argument in 'it's over {d}'`라는 compile error가 납니다. type도 검사합니다. format 문자열을 `"{s}'s power is {s}\n"`으로 바꾸면 `invalid format string 's' for type 'u64'`라는 error가 납니다. compile time에 format 문자열을 모른다면 이런 검사도 compile time에 할 수 없습니다. 그래서 compile time에 알려진 값을 요구하는 것입니다.

`comptime`이 여러분의 coding에 바로 영향을 주는 부분이 하나 있습니다. 정수와 부동소수점 literal의 기본 type인 `comptime_int`와 `comptime_float`라는 특별한 type입니다. `var i = 0;`은 유효한 code가 아닙니다. `variable of type 'comptime_int' must be const or comptime`이라는 compile error가 납니다. `comptime` code는 compile time에 알려진 data만 다룰 수 있고, 정수와 부동소수점에서는 그런 data를 `comptime_int`와 `comptime_float`라는 특별한 type으로 구분합니다. 이 type의 값은 compile time 실행에 쓸 수 있습니다. 하지만 대부분의 시간을 compile time에 실행할 code를 짜는 데 쓰지는 않을 테니 그다지 유용한 기본값은 아닙니다. 그래서 변수에 type을 명시해야 합니다.

```zig
var i: usize = 0;
var j: f64 = 0;
```

> 이 error는 `var`를 썼기 때문에 발생했습니다. `const`를 썼다면 error가 나지 않았을 것입니다. `comptime_int`는 **반드시** const여야 한다는 것이 이 error의 요점이니까요.

comptime은 나중에 generic을 다룰 때 조금 더 살펴보겠습니다.

이 code에서 또 하나 특별한 것은 낯선 모양의 `.{user.name, user.power}`입니다. 앞에서 본 `print`의 정의에 따르면 이 값은 `anytype` type의 변수에 해당합니다. 이 type을 Java의 `Object`나 Go의 `any`(`interface{}`)와 혼동하면 안 됩니다. Zig는 전달된 type에 맞는 전용 `print` 함수를 compile time에 만들어 냅니다.

그렇다면 우리는 **무엇을** 전달하고 있는 걸까요? compiler가 구조체의 type을 추론하게 할 때 `.{...}` 표기를 본 적이 있습니다. 이번에도 비슷합니다. 이 표기는 익명 구조체 literal을 만듭니다. 다음 code를 봅시다.

```zig
pub fn main() void {
	std.debug.print("{}\n", .{.{.year = 2023, .month = 8}});
}
```

출력은 다음과 같습니다.

```text
.{ .year = 2023, .month = 8 }
```

여기서는 익명 구조체에 `year`와 `month`라는 field 이름을 붙였습니다. 원래 code에서는 이름을 붙이지 않았습니다. 그러면 "0", "1", "2" 같은 field 이름이 자동으로 생깁니다. 둘 다 익명 구조체 literal이지만, field 이름이 없는 것은 흔히 **tuple**이라고 부릅니다. `print` 함수는 tuple을 받아서 format 문자열에 나오는 순서에 맞는 인수를 찾아 씁니다.

Zig에는 함수 overloading도 없고 가변 인수 함수(인수를 임의 개수만큼 받는 함수)도 없습니다. 대신 전달된 type에 맞춰 특화된 함수를 만들어 내는 compiler가 있습니다. compiler가 직접 추론하고 만들어 낸 type도 예외가 아닙니다.
