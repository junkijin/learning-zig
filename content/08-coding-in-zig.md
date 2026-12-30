---
title: Zig로 coding하기
order: 8
source: https://www.openmymind.net/learning_zig/coding_in_zig/
---

이제 언어의 많은 부분을 다루었으니, 몇 가지 주제를 다시 살펴보고 Zig를 실제로 쓸 때 필요한 내용을 더 알아보면서 마무리하겠습니다. 그 과정에서 표준 library를 더 많이 소개하고, 앞에서보다 덜 단순한 code를 보여 드리겠습니다.

## Dangling Pointers

dangling pointer 예제를 더 살펴보는 것으로 시작합니다. 왜 여기에 집중하는지 의아할 수 있지만, garbage collection이 있는 언어를 쓰다 왔다면 아마 이것이 가장 큰 난관일 것입니다.

다음 code가 무엇을 출력할지 알 수 있나요?

```zig
const std = @import("std");

pub fn main() !void {
	var gpa: std.heap.SafeAllocator = .init(std.heap.page_allocator, .{});
	const allocator = gpa.allocator();

	var lookup = std.StringHashMap(User).init(allocator);
	defer lookup.deinit();

	const goku = User{.power = 9001};

	try lookup.put("Goku", goku);

	// optional을 반환합니다. "Goku"가 hash map에 없으면
	// .?에서 panic이 발생합니다
	const entry = lookup.getPtr("Goku").?;

	std.debug.print("Goku's power is: {d}\n", .{entry.power});

	// 항목이 제거됐는지에 따라 true/false를 반환합니다
	_ = lookup.remove("Goku");

	std.debug.print("Goku's power is: {d}\n", .{entry.power});
}

const User = struct {
	power: i32,
};
```

제가 실행했을 때는 다음과 같이 나왔습니다.

```text
Goku's power is: 9001
Goku's power is: -1431655766
```

이 code에는 Zig의 generic `std.StringHashMap`이 나옵니다. key type을 `[]const u8`로 정한, `std.AutoHashMap`의 특화 version입니다. 무슨 일이 일어나는지 100% 확신할 수는 없더라도, `lookup`에서 항목을 `remove`한 뒤에 두 번째 `print`를 호출했기 때문에 이런 결과가 나왔다고 짐작할 수 있습니다. `remove` 호출을 주석 처리하면 정상적으로 출력됩니다.

이 code를 이해하는 열쇠는 data와 memory가 어디에 존재하는지, 달리 말해 누가 **소유**하는지 의식하는 것입니다. Zig의 인수는 값으로 전달된다는 점, 즉 값의 (얕은) 복사본을 넘긴다는 점을 기억하세요. `lookup`에 있는 `User`는 `goku`가 참조하는 memory와 다른 memory입니다. 위 code에는 사용자가 **두 명** 있고 각각 소유자가 다릅니다. `goku`는 `main`이 소유하고, 그 복사본은 `lookup`이 소유합니다.

`getPtr` method는 map에 있는 값을 가리키는 pointer를 반환합니다. 여기서는 `*User`입니다. 문제는 바로 여기에 있습니다. `remove`를 호출하면 `entry` pointer가 무효가 됩니다. 이 예제에서는 `getPtr`과 `remove`가 가까이 있어 문제가 꽤 분명합니다. 하지만 다른 곳에서 항목의 참조를 들고 있는 줄 모르고 `remove`를 호출하는 code도 쉽게 상상할 수 있습니다.

> 이 예제를 작성할 때 저도 무슨 일이 일어날지 확신하지 못했습니다. `remove`가 내부 flag만 설정하고 실제 제거는 나중으로 미루도록 구현됐을 수도 있기 때문입니다. 만약 그랬다면 위 code는 이런 단순한 경우에는 "동작했을지" 몰라도, 더 복잡하게 쓰면 실패했을 것입니다. debugging하기가 끔찍하게 어려울 것 같습니다.

`remove`를 호출하지 않는 방법 말고도 해결책은 몇 가지 있습니다. 첫 번째는 `getPtr` 대신 `get`을 쓰는 것입니다. 그러면 `*User` 대신 `User`를 반환하므로 `lookup`에 있는 값의 복사본을 얻습니다. 이제 `User`가 세 개 생깁니다.

1. 원래의 `goku`. 함수에 묶여 있습니다.
2. `lookup`에 있는 복사본. lookup이 소유합니다.
3. 복사본의 복사본인 `entry`. 역시 함수에 묶여 있습니다.

`entry`는 이제 사용자의 독립된 복사본이므로 `lookup`에서 항목을 제거해도 무효가 되지 않습니다.

두 번째 방법은 `lookup`의 type을 `StringHashMap(User)`에서 `StringHashMap(*const User)`로 바꾸는 것입니다. 다음 code는 잘 동작합니다.

```zig
const std = @import("std");

pub fn main() !void {
	var gpa: std.heap.SafeAllocator = .init(std.heap.page_allocator, .{});
	const allocator = gpa.allocator();

	// User -> *const User
	var lookup = std.StringHashMap(*const User).init(allocator);
	defer lookup.deinit();

	const goku = User{.power = 9001};

	// goku -> &goku
	try lookup.put("Goku", &goku);

	// getPtr -> get
	const entry = lookup.get("Goku").?;

	std.debug.print("Goku's power is: {d}\n", .{entry.power});
	_ = lookup.remove("Goku");
	std.debug.print("Goku's power is: {d}\n", .{entry.power});
}

const User = struct {
	power: i32,
};
```

위 code에는 미묘한 점이 여럿 있습니다. 먼저 `User`는 이제 `goku` 하나뿐입니다. `lookup`에 있는 값과 `entry`는 모두 `goku`의 참조입니다. `remove`를 호출하면 여전히 `lookup`에서 값이 제거되지만, 그 값은 `goku`의 주소일 뿐 `goku` 자체가 아닙니다. `getPtr`을 그대로 썼다면 `remove` 때문에 무효가 된 `**User`를 얻었을 것입니다. 두 해결책 모두 `getPtr` 대신 `get`을 써야 했지만, 이번에는 `User` 전체가 아니라 주소만 복사합니다. 객체가 크면 상당한 차이가 날 수 있습니다.

모든 code가 함수 하나에 들어 있고 `User`처럼 작은 값을 다루다 보니 여전히 억지로 만든 문제처럼 느껴집니다. data 소유권을 당장 신경 써야만 하는 그럴듯한 예제가 필요합니다.

## 소유권

저는 hash map을 아주 좋아합니다. 누구나 알고 누구나 쓰기 때문입니다. 쓰임새도 다양해서 여러분도 대부분 직접 겪어 보았을 것입니다. hash map은 잠깐 조회하는 용도로도 쓸 수 있지만 오래 살아 있는 경우가 많고, 그러면 값도 그만큼 오래 살아 있어야 합니다.

다음 code는 terminal에서 입력한 이름으로 `lookup`을 채웁니다. 빈 이름을 입력하면 입력 loop가 끝납니다. 마지막으로 입력한 이름 중에 "Leto"가 있는지 확인합니다.

```zig
const std = @import("std");
const builtin = @import("builtin");

pub fn main(init: std.process.Init) !void {
  // `std.process.Init` 매개변수는 6장에서 잠깐 보았습니다. "juicy main"이라고
  // 하며 Zig 0.16에 추가됐습니다. 꼭 써야 하는 것은 아니지만, 대부분의
  // program에 필요한 상투적인 설정 code를 줄여 줍니다. 여기서는 기본 `io`
  // instance를 얻으려고 썼습니다(쓰는 김에 할당자도 얻습니다).
  // `Io`는 이 tutorial에서 다루지 않습니다.
  const io = init.io;
  const allocator = init.gpa;

  var lookup = std.StringHashMap(User).init(allocator);
  defer lookup.deinit();

  var buf: [30]u8 = undefined;
  var stdin = std.Io.File.stdin().reader(io, &buf);

  var stdout = std.Io.File.stdout().writer(io, &.{});

  var i: i32 = 0;
  while (true) : (i += 1) {
    try stdout.interface.print("Please enter a name: ", .{});
    var name = try stdin.interface.takeDelimiter('\n') orelse break;
    if (builtin.target.os.tag == .windows) {
      // Windows에서는 줄이 \r\n으로 끝납니다.
      // \r을 잘라 내야 합니다
      name = @constCast(std.mem.trimEnd(u8, name, "\r"));
    }
    if (name.len == 0) {
      break;
    }
    try lookup.put(name, .{.power = i});
  }

  const has_leto = lookup.contains("Leto");
  std.debug.print("{any}\n", .{has_leto});
}

const User = struct {
  power: i32,
};
```

> 이 code의 첫 version은 Windows에서 compile되지 않아서 지금 보이는 `@constCast`를 추가해야 했습니다. 다른 내장 함수도 보았지만 이것은 더 고급입니다. 그 줄을 통째로 뺄지 고민했지만, Windows 사용자도 따라올 수 있게 하고 싶었고 그러려면 끝을 잘라 내야 했습니다. 이 경우에만 쓸 수 있는 더 간단한 해결책도 있었지만 안전하지 않은 `@constCast`를 그대로 쓰기로 했습니다. 이 예제를 바탕으로 왜 `@constCast`가 필요한지 설명한 [blog 글](https://www.openmymind.net/Zigs-ConstCast/)도 썼지만 훨씬 어려운 내용입니다. Zig를 좀 더 써 본 뒤에 다시 보는 것이 좋을 것입니다.

이 code는 대소문자를 구분하지만, "Leto"를 아무리 정확히 입력해도 `contains`는 언제나 `false`를 반환합니다. `lookup`을 순회하면서 key와 값을 출력해 debugging해 봅시다.

```zig
// 이 code를 while loop 뒤에 넣으세요

var it = lookup.iterator();
while (it.next()) |kv| {
	std.debug.print("{s} == {any}\n", .{kv.key_ptr.*, kv.value_ptr.*});
}
```

이 iterator pattern은 Zig에서 흔히 볼 수 있으며 `while`과 optional type의 synergy를 활용합니다. iterator가 돌려주는 항목에는 key와 값을 가리키는 pointer가 들어 있어서, 주소가 아니라 실제 값에 접근하려고 `.*`로 역참조합니다. 출력은 무엇을 입력했느냐에 따라 다르지만 저는 다음과 같은 결과를 얻었습니다.

```text
Please enter a name: Paul
Please enter a name: Teg
Please enter a name: Leto
Please enter a name:

et == .{ .power = 1 }

eto == .{ .power = 0 }

eto == .{ .power = 2 }
false
```

값은 괜찮아 보이지만 key는 그렇지 않습니다. 무슨 일인지 잘 모르겠다면 아마 제 탓일 것입니다. 앞에서 제가 일부러 여러분의 주의를 돌렸습니다. hash map은 오래 살아 있는 경우가 많으니 **값**도 오래 살아 있어야 한다고 했습니다. 사실은 값**뿐만 아니라** key도 오래 살아 있어야 합니다! `name`을 `while` loop 안에서 정의했다는 점에 주목하세요. `put`을 호출할 때 hash map보다 수명이 훨씬 짧은 key를 넘기고 있습니다. `name`을 `while` loop **밖으로** 옮기면 수명 문제는 해결되지만, 매 반복에서 buffer를 재사용합니다. key가 가리키는 data를 변경하므로 여전히 제대로 동작하지 않습니다. 위의 출력에서 key가 모두 마지막에 입력한 "Leto"의 흔적처럼 보이고, 첫 글자는 마지막 빈 입력의 줄바꿈으로 덮여 있는 것도 그 때문입니다.

위 code의 해결책은 사실상 하나뿐입니다. `lookup`이 key를 소유해야 합니다. 한 줄을 추가하고 한 줄을 바꿔야 합니다.

```zig
// 기존의 lookup.put을 다음 두 줄로 바꿉니다
const owned_name = try allocator.dupe(u8, name);

// name -> owned_name
try lookup.put(owned_name, .{.power = i});
```

`dupe`는 처음 보는 `std.mem.Allocator`의 method로, memory를 할당해 주어진 값의 복사본을 만듭니다. 이제 key가 heap에 있어 `lookup`보다 오래 살아 있으므로 code가 잘 동작합니다. 그런데 문자열의 수명을 너무 잘 늘린 나머지 memory 누수가 생겼습니다.

`lookup.deinit`을 호출하면 key와 값도 알아서 해제될 것이라고 생각했을지도 모릅니다. 하지만 `StringHashMap`이 모든 경우에 쓸 수 있는 만능 해결책은 없습니다. 첫째, key가 해제할 수 없는 문자열 literal일 수 있습니다. 둘째, 다른 할당자로 만들었을 수도 있습니다. 마지막으로 더 고급 사례이지만, hash map이 key를 소유하지 않는 것이 정당한 경우도 있습니다.

유일한 해결책은 key를 직접 해제하는 것입니다. 이쯤이면 `UserLookup` type을 따로 만들고 `deinit` 함수에 이 정리 logic을 encapsulate하는 것이 합리적이겠지만, 여기서는 그냥 지저분하게 두겠습니다.

```zig
// 기존 code:
//   defer lookup.deinit();
// 다음으로 바꿉니다:
defer {
	var it = lookup.keyIterator();
	while (it.next()) |key| {
		allocator.free(key.*);
	}
	lookup.deinit();
}
```

block과 함께 쓴 `defer`는 여기서 처음 나왔습니다. 이 `defer`는 key를 하나씩 해제한 다음 `lookup`을 정리합니다. key만 순회하려고 `keyIterator`를 썼습니다. iterator가 돌려주는 값은 hash map에 있는 key를 가리키는 pointer인 `*[]const u8`입니다. `dupe`로 할당한 것은 실제 값이므로 그것을 해제하기 위해 `.*`로 역참조합니다.

dangling pointer와 memory 관리 이야기는 정말로 여기까지입니다. 지금까지 이야기한 내용이 아직 불분명하거나 너무 추상적으로 느껴질 수도 있습니다. 직접 풀어야 할 구체적인 문제가 생겼을 때 다시 읽어도 괜찮습니다. 다만 간단하지 않은 program을 작성할 생각이라면 거의 틀림없이 익혀야 할 내용입니다. 마음이 내킬 때 입력 loop 예제를 가지고 이것저것 시도해 보기를 권합니다. 우리가 해야 했던 memory 관리를 모두 encapsulate하는 `UserLookup` type을 만들어 보세요. 값을 `User` 대신 `*User`로 바꿔 사용자를 heap에 만들고, key를 해제한 것처럼 해제해 보세요. `std.testing.allocator`를 써서 새 구조체의 test를 작성하고 memory 누수가 없는지 확인해 보세요.

## ArrayList

이제 `IntList`와 우리가 만든 generic version은 잊어도 됩니다. 반가운 소식이죠. Zig에는 제대로 된 동적 배열 구현인 `std.ArrayList(T)`가 있습니다.

꽤 평범한 내용이지만, 워낙 자주 필요하고 자주 쓰는 자료 구조이니 실제로 어떻게 쓰는지 볼 만합니다.

```zig
const std = @import("std");
const builtin = @import("builtin");
const Allocator = std.mem.Allocator;

pub fn main(init: std.process.Init) !void {
  const io = init.io;
  const allocator = init.gpa;

  var arr: std.ArrayList(User) = .empty;
  defer {
    for (arr.items) |user| {
      user.deinit(allocator);
    }
    arr.deinit(allocator);
  }

  var buf: [30]u8 = undefined;
  var stdin = std.Io.File.stdin().reader(io, &buf);
  var stdout = std.Io.File.stdout().writer(io, &.{});

  var i: i32 = 0;
  while (true) : (i += 1) {
    try stdout.interface.print("Please enter a name: ", .{});
    var name = try stdin.interface.takeDelimiter('\n') orelse break;

    if (builtin.target.os.tag == .windows) {
      // Windows에서는 줄이 \r\n으로 끝납니다.
      // \r을 잘라 내야 합니다
      name = @constCast(std.mem.trimEnd(u8, name, "\r"));
    }
    if (name.len == 0) {
      break;
    }
    const owned_name = try allocator.dupe(u8, name);
    try arr.append(allocator, .{.name = owned_name, .power = i});
  }

  var has_leto = false;
  for (arr.items) |user| {
    if (std.mem.eql(u8, "Leto", user.name)) {
      has_leto = true;
      break;
    }
  }

  std.debug.print("{any}\n", .{has_leto});
}

const User = struct {
  name: []const u8,
  power: i32,

  fn deinit(self: User, allocator: Allocator) void {
    allocator.free(self.name);
  }
};
```

앞에서 본 hash map code를 `ArrayList(User)`로 다시 작성한 것입니다. 수명과 memory 관리 규칙은 똑같이 적용됩니다. 여전히 `dupe`로 이름을 복사하고, `ArrayList`를 `deinit`하기 전에 이름을 하나씩 해제한다는 점에 주목하세요.

Zig에 property나 비공개 field가 없다는 사실을 짚고 넘어가기에 좋은 때입니다. `arr.items`에 접근해 값을 순회하는 code에서 확인할 수 있습니다. property가 없는 이유는 예상치 못한 일이 생길 여지를 없애기 위해서입니다. Zig에서는 field에 접근하는 것처럼 보이면 정말로 field에 접근하는 **것입니다**. 개인적으로 비공개 field가 없는 것은 실수라고 생각하지만, 충분히 우회할 수 있습니다. 저는 field 이름 앞에 밑줄을 붙여 "내부에서만 사용"한다는 뜻을 나타냅니다.

문자열 "type"은 `[]u8`이나 `[]const u8`이므로, .NET의 `StringBuilder`나 Go의 `strings.Builder` 같은 문자열 builder로는 `ArrayList(u8)`이 알맞습니다.

## anytype

1부에서 `anytype`을 짧게 이야기했습니다. compile time duck typing의 꽤 유용한 형태입니다. 다음은 간단한 logger입니다.

```zig
pub const Logger = struct {
	level: Level,

	// "error"는 예약어입니다. @"..." 안의 이름은 언제나
	// 식별자로 취급됩니다
	const Level = enum {
		debug,
		info,
		@"error",
		fatal,
	};

	fn info(logger: Logger, msg: []const u8, out: anytype) !void {
		if (@backingInt(logger.level) <= @backingInt(Level.info)) {
			try out.writeAll(msg);
		}
	}
};
```

> `@backingInt`는 열거형의 정수 값을 구하는 내장 함수입니다. Zig 0.17에서 추가됐으며 예전 이름은 `@intFromEnum`입니다.

`info` 함수의 `out` 매개변수는 type이 `anytype`입니다. 따라서 `Logger`는 `[]const u8`을 받고 `!void`를 반환하는 `writeAll` method가 있는 구조체라면 어디에든 message를 기록할 수 있습니다. runtime 기능이 아닙니다. type 검사는 compile time에 이루어지고, 사용한 type마다 알맞은 type의 함수가 만들어집니다. 필요한 함수(여기서는 `writeAll`뿐)가 없는 type으로 `info`를 호출하면 compile error가 납니다.

```zig
const l = Logger{.level = .info};
try l.info("server started", true);
```

error는 `no field or member function named 'writeAll' in 'bool'`입니다. 하지만 `writeAll`을 구현한 `*std.Io.Writer`를 넘기면 code가 동작합니다.

```zig
pub fn main() !void {
    const l = Logger{.level = .info};

    const w = LineLimiter{.max = 80};
    const msg: [85]u8 = @splat('a');
    try l.info(&msg, &w);
}

const LineLimiter = struct {
    max: usize,

    pub fn writeAll(self: *const LineLimiter, data: []const u8) !void {
        var remaining = data;
        while (remaining.len > 0) {
            const len = @min(self.max, remaining.len);
            std.debug.print("{s}\n", .{remaining[0..len]});
            remaining = remaining[len..];
        }
    }
};
```

`@splat`은 배열의 모든 원소를 같은 값으로 채웁니다. 여기서는 `a`가 85개 이어진 message를 만듭니다.

> 예전 code에서는 `"a" ** 85`처럼 배열을 반복하는 `**` 연산자를 볼 수 있습니다. 이 문법은 Zig 0.17에서 없어졌습니다.

이 경우 LineLimiter를 더 두루 쓸 수 있게 하려면 `*std.Io.Writer` interface를 구현하는 편이 나을 것입니다. 하지만 Writer와 Reader interface를 다시 설계한 Zig 0.15 이전에는 범용 writer를 받는 데 anytype을 흔히 썼습니다. 이런 용도는 점차 사라지겠지만, `anytype`을 거의 같은 방식으로 쓰는 code는 틀림없이 계속 보고 또 쓰게 될 것입니다. 다양한 writer를 받는 용도가 아닐 뿐입니다.

## @TypeOf

앞에서 여러 변수의 type을 살펴볼 때 `@TypeOf`를 썼습니다. 사용한 방식만 보면 type의 이름을 문자열로 반환한다고 생각할 만합니다. 하지만 PascalCase 함수이니 그렇지 않다는 것을 알 수 있습니다. 이 함수는 `type`을 반환합니다.

제가 `anytype`을 즐겨 쓰는 용도 중 하나는 내장 함수 `@TypeOf`, `@hasField`와 짝지어 test 도우미를 작성하는 것입니다. 지금까지 본 `User` type은 모두 아주 단순했지만, field가 많은 더 복잡한 구조체라고 상상해 보세요. 많은 test에서 `User`가 필요하지만 test와 관련된 field만 지정하고 싶습니다. `userFactory`를 만들어 봅시다.

```zig
fn userFactory(data: anytype) User {
	const T = @TypeOf(data);
	return .{
		.id = if (@hasField(T, "id")) data.id else 0,
		.power = if (@hasField(T, "power")) data.power else 0,
		.active  = if (@hasField(T, "active")) data.active else true,
		.name  = if (@hasField(T, "name")) data.name else "",
	};
}

pub const User = struct {
	id: u64,
	power: u64,
	active: bool,
	name: [] const u8,
};
```

`userFactory(.{})`를 호출하면 기본 사용자를 만들 수 있고, `userFactory(.{.id = 100, .active = false})`처럼 특정 field만 덮어쓸 수도 있습니다. 작은 pattern이지만 저는 정말 좋아합니다. metaprogramming의 세계에 내딛는 첫걸음으로도 좋습니다.

더 흔하게는 `@TypeOf`를 `std.lang.Type`을 반환하는 `@typeInfo`와 짝지어 씁니다. `std.lang.Type`은 type을 완전하게 설명하는 강력한 tagged union입니다. `std.json.Stringify.value` 함수는 전달받은 `value`에 이것을 재귀적으로 적용해 어떻게 직렬화할지 알아냅니다.

## Zig Build

의존성이 여러 개이고 target도 다양한 복잡한 project를 설정하는 방법이 나오기를 기다리며 이 글을 끝까지 읽었다면 실망할지도 모르겠습니다. Zig의 build system은 강력합니다. libsodium처럼 Zig로 작성하지 않은 project에서 쓰는 사례도 늘고 있을 정도입니다. 아쉽게도 그만큼 강력해서, 단순한 용도로 쓰기에는 사용법도 이해하기도 아주 쉽지는 않습니다.

> 사실은 저도 Zig의 build system을 설명할 만큼 잘 알지 못합니다.

그래도 간단히 훑어볼 수는 있습니다. 지금까지 Zig code를 실행할 때 `zig run learning.zig`를 썼고, test를 실행할 때 `zig test learning.zig`도 한 번 썼습니다. `run`과 `test` 명령은 이것저것 시도해 보기에는 충분하지만, 더 복잡한 일에는 `build` 명령이 필요합니다. `build` 명령은 특별한 진입점인 `build` 함수가 있는 `build.zig` file을 사용합니다. 뼈대는 다음과 같습니다.

```zig
// build.zig

const std = @import("std");

pub fn build(b: *std.Build) !void {
	_ = b;
}
```

모든 build에는 기본 단계(step)인 "install"이 있어서 이제 `zig build install`을 실행할 수 있습니다. 하지만 file이 거의 비어 있으니 의미 있는 결과물은 나오지 않습니다. program의 진입점이 `learning.zig`에 있다고 build에 알려 줘야 합니다.

```zig
const std = @import("std");

pub fn build(b: *std.Build) !void {
	const target = b.standardTargetOptions(.{});
	const optimize = b.standardOptimizeOption(.{});

	// 실행 file을 설정합니다
	const exe = b.addExecutable(.{
		.name = "learning",
		.root_module = b.createModule(.{
			.target = target,
			.optimize = optimize,
			.root_source_file = b.path("learning.zig"),
		}),
	});
	b.installArtifact(exe);
}
```

이제 `zig build install`을 실행하면 `./zig-out/bin/learning`에 binary가 생깁니다. 표준 target과 최적화 option을 썼으므로 명령줄 인수로 기본값을 바꿀 수 있습니다. 예를 들어 Windows용으로 크기를 최적화한 program을 build하려면 다음과 같이 합니다.

```zig
zig build install -Doptimize=small -Dtarget=x86_64-windows-gnu
```

실행 file에는 기본 단계인 "install" 외에 "run"과 "test" 단계를 두는 경우가 많습니다. library라면 "test" 단계 하나만 있을 수도 있습니다. 인수가 없는 기본적인 `run`을 만들려면 build 끝에 네 줄을 추가해야 합니다.

```zig
// b.installArtifact(exe); 다음에 추가합니다

const run_cmd = b.addRunArtifact(exe);
run_cmd.step.dependOn(b.getInstallStep());

const run_step = b.step("run", "Start learning!");
run_step.dependOn(&run_cmd.step);
```

`dependOn`을 두 번 호출해 의존 관계를 두 개 만듭니다. 첫 번째는 새 실행 명령을 내장된 install 단계에 연결합니다. 두 번째는 "run" 단계를 방금 만든 실행 명령에 연결합니다. 실행 명령과 실행 단계가 왜 따로 필요한지 궁금할 수 있습니다. 저는 더 복잡한 구성을 지원하려고 나눈 것이라고 생각합니다. 여러 명령에 의존하는 단계나 여러 단계에서 함께 쓰는 명령처럼 말입니다. `zig build --help`를 실행하고 맨 위로 scroll하면 새로 만든 "run" 단계가 보입니다. 이제 `zig build run`으로 program을 실행할 수 있습니다.

"test" 단계를 추가하려면 방금 추가한 실행 code를 거의 그대로 복제하되, `b.addExecutable` 대신 `b.addTest`로 시작합니다.

```zig
const mod = b.createModule(.{
	.target = target,
	.optimize = optimize,
	.root_source_file = b.path("learning.zig"),
});

{
	// exe를 설정합니다
	const exe = b.addExecutable(.{
			.name = "learning",
			.root_module = mod,
	});
	b.installArtifact(exe);

	const run_cmd = b.addRunArtifact(exe);
	run_cmd.step.dependOn(b.getInstallStep());
	const run_step = b.step("run", "Start learning!");
	run_step.dependOn(&run_cmd.step);
}

{
	// tests를 설정합니다
	const tests = b.addTest(.{
		.root_module = mod,
	});

	const test_cmd = b.addRunArtifact(tests);
	test_cmd.step.dependOn(b.getInstallStep());
	const test_step = b.step("test", "Run the tests");
	test_step.dependOn(&test_cmd.step);
}
```

이 단계의 이름은 "test"로 지었습니다. `zig build --help`를 실행하면 사용할 수 있는 단계에 "test"가 추가로 보일 것입니다. 아직 test가 없으니 제대로 동작하는지 알기 어렵습니다. `learning.zig`에 다음을 추가하세요.

```zig
test "dummy build test" {
	try std.testing.expectEqual(false, true);
}
```

이제 `zig build test`를 실행하면 test가 실패할 것입니다. test를 고치고 `zig build test`를 다시 실행하면 아무것도 출력되지 않습니다. Zig의 test runner는 기본적으로 실패했을 때만 출력하기 때문입니다. 저처럼 성공하든 실패하든 항상 요약을 보고 싶다면 `zig build test --summary all`을 쓰세요.

시작하는 데 필요한 최소한의 구성은 이 정도입니다. 하지만 무언가를 build해야 할 때 Zig로 아마 할 수 있을 테니 안심해도 됩니다. 마지막으로 project root에서 `zig init`을 실행하면 설명이 잘 달린 build.zig file을 Zig가 만들어 줍니다. 아마 이 방법을 쓰는 것이 좋을 것입니다.

## Third-party 의존성

Zig에 내장된 package manager는 비교적 새로운 기능이라 다듬어지지 않은 부분이 여럿 있습니다. 개선할 여지는 있지만 지금 그대로도 쓸 만합니다. package를 만드는 것과 package를 사용하는 것, 두 부분을 살펴봐야 합니다. 하나씩 전부 해 보겠습니다.

먼저 `calc`라는 새 folder를 만들고 file을 세 개 만듭니다. 첫 번째는 `add.zig`이고 내용은 다음과 같습니다.

```zig
// 숨은 학습 내용이 하나 있습니다. b의 type과
// 반환 type을 보세요!!

pub fn add(a: anytype, b: @TypeOf(a)) @TypeOf(a) {
	return a + b;
}

const testing = @import("std").testing;
test "add" {
	try testing.expectEqual(32, add(30, 2));
}
```

두 값을 더하려고 package를 통째로 만드는 것이 조금 우습지만, 덕분에 packaging에만 집중할 수 있습니다. 다음으로 똑같이 우스운 `calc.zig`를 추가합니다.

```zig
pub const add = @import("add.zig").add;

test {
	// 기본적으로 지정한 file에 있는 test만
	// 포함됩니다. 이 마법 같은 한 줄을 쓰면
	// 중첩된 모든 container를 참조하게 되어
	// 함께 test됩니다.
	@import("std").testing.refAllDecls(@This());
}
```

code를 `calc.zig`와 `add.zig`로 나눈 것은 `zig build`가 project file을 모두 자동으로 build하고 packaging한다는 것을 보여 주기 위해서입니다. 마지막으로 `build.zig`를 추가합니다.

```zig
const std = @import("std");

pub fn build(b: *std.Build) !void {
	const target = b.standardTargetOptions(.{});
	const optimize = b.standardOptimizeOption(.{});

	const tests = b.addTest(.{
		.root_module = b.createModule(.{
			.target = target,
			.optimize = optimize,
			.root_source_file = b.path("calc.zig"),
		}),
	});

	const test_cmd = b.addRunArtifact(tests);
	test_cmd.step.dependOn(b.getInstallStep());
	const test_step = b.step("test", "Run the tests");
	test_step.dependOn(&test_cmd.step);
}
```

모두 앞 절에서 본 내용의 반복입니다. 이제 `zig build test --summary all`을 실행할 수 있습니다.

`learning` project와 앞에서 만든 `build.zig`로 돌아갑시다. 먼저 local의 `calc`를 의존성으로 추가하겠습니다. 세 가지를 추가해야 합니다. 첫째, `calc.zig`를 가리키는 module을 만듭니다.

```zig
// build 함수의 위쪽,
// addExecutable을 호출하기 전에 넣으면 됩니다.

const calc_module = b.createModule(.{
	.root_source_file = b.path("PATH_TO_CALC_PROJECT/calc.zig"),
});
```

`calc.zig`의 경로는 여러분의 환경에 맞게 바꿔야 합니다. 이제 이 module을 기존의 `exe`와 `tests` 변수 양쪽에 추가해야 합니다. `build.zig`가 점점 복잡해지고 있으니 조금 정리해 보겠습니다.

```zig
const std = @import("std");

pub fn build(b: *std.Build) !void {
	const target = b.standardTargetOptions(.{});
	const optimize = b.standardOptimizeOption(.{});

	const calc_module = b.createModule(.{
		.root_source_file = b.path("PATH_TO_CALC_PROJECT/calc.zig"),
	});

	const mod = b.createModule(.{
		.target = target,
		.optimize = optimize,
		.root_source_file = b.path("learning.zig"),
		.imports = &.{
			.{.name = "calc", .module = calc_module},
		},
	});

	// 앞에서처럼 exe와 test를 설정합니다
}
```

이제 project 안에서 `@import("calc")`를 쓸 수 있습니다.

```zig
const calc = @import("calc");
...
calc.add(1, 2);
```

원격 의존성을 추가하려면 손이 조금 더 갑니다. 먼저 `calc` project로 돌아가서 module을 정의해야 합니다. project 자체가 module이라고 생각할 수도 있지만, project 하나가 여러 module을 공개할 수 있으므로 명시적으로 만들어야 합니다. `createModule`은 project 안에서만 쓰는 비공개 module을 만들므로, 이번에는 `addModule`을 쓰고 반환값은 버립니다. `addModule`을 호출하는 것만으로 module이 정의되고, 다른 project에서 그 module을 import할 수 있습니다.

```zig
_ = b.addModule("calc", .{
	.root_source_file =  b.path("calc.zig"),
});
```

library에서 바꿔야 할 것은 이것뿐입니다. 원격 의존성을 연습하는 것이므로 이 `calc` project를 여러분의 GitHub 저장소에 올리세요. 이제 학습용 project에서 import할 수 있습니다.

> 옮긴이: 원문은 저자가 올려 둔 [calc.zig](https://github.com/karlseguin/calc.zig)를 import합니다. 하지만 이 저장소는 예전 build API를 쓰고 있어서 Zig 0.17에서는 build되지 않습니다.

학습용 project로 돌아와서 `build.zig.zon`이라는 새 file을 만들어야 합니다. "ZON"은 Zig Object Notation의 약자입니다. Zig data를 사람이 읽을 수 있는 형식으로 표현하고, 그 형식을 다시 Zig code로 바꿀 수 있게 해 줍니다. `build.zig.zon`의 내용은 다음과 같습니다.

```zig
.{
  .name = .learning,
  .paths = .{""},
  .version = "0.0.0",
  // Zig가 제안하는 값으로 바꾸세요
  .fingerprint = 0xcf05a4c2c1ea7c1a,
  .dependencies = .{
    .calc = .{
      .url = "https://github.com/YOUR_NAME/calc/archive/COMMIT_HASH.tar.gz",
    },
  },
}
```

`url`의 `YOUR_NAME`과 `COMMIT_HASH`는 여러분의 GitHub 이름과 git commit hash로 바꿔야 합니다. `fingerprint`는 `name`과 함께 package를 식별하는 값으로, 꼭 있어야 하고 한번 정하면 바꾸지 않습니다. 위의 값을 베끼지 말고, 이 줄을 뺀 채로 `zig build`를 실행해 보세요. Zig가 여러분이 쓸 값을 제안하는 error를 보여 줍니다.

이 의존성을 사용하려면 `build.zig`에서 한 곳을 바꿔야 합니다.

```zig
// 이 code를:
const calc_module = b.createModule(.{
	.root_source_file = b.path("PATH_TO_CALC_PROJECT/calc.zig"),
});

// 이렇게 바꿉니다:
const calc_dep = b.dependency("calc", .{.target = target, .optimize = optimize});
const calc_module = calc_dep.module("calc");
```

`build.zig.zon`에서 의존성의 이름을 `calc`로 지었고, 여기서 바로 그 의존성을 불러옵니다. 그리고 이 의존성에서 `calc` module을 가져옵니다. `calc`의 `build.zig`에서 module에 붙인 이름입니다.

`zig build test`를 실행하면 error가 나올 것입니다. 의존성의 내용을 확인하는 데 쓰는 `hash`가 없기 때문입니다.

```text
build.zig.zon:9:14: error: dependency is missing hash field
      .url = "https://github.com/YOUR_NAME/calc/archive/COMMIT_HASH.tar.gz",
             ^~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
note: expected .hash = "N-V-__8AAHcEAAC34rOYM101gcsuspTKDTkm1Ufw7zpNzlbU",
```

`note`에 나온 `.hash = "...",` 줄을 복사해 `build.zig.zon`의 `.url` 아래에 붙여 넣고 `zig build test`를 다시 실행하세요. 이제 모두 잘 동작할 것입니다.

> `url`과 `hash`를 직접 적는 대신 `zig fetch --save=calc <url>`을 실행하면 Zig가 package를 내려받고 `build.zig.zon`에 두 값을 모두 채워 줍니다.

할 일이 많아 보이고, 저도 이 과정이 간소해지기를 바랍니다. 하지만 대부분은 다른 project에서 복사해 붙여 넣으면 되고, 한번 설정하면 더 신경 쓸 필요가 없습니다.

---

핵심 자료 구조 몇 가지를 살펴보고 앞 장들의 내용을 크게 한데 엮으면서 많은 것을 다루었습니다. code는 조금 더 복잡해져서, 개별 문법에 집중하기보다 실제 code에 가까워졌습니다. 이런 복잡함에도 code가 대부분 이해됐을지도 모른다고 생각하면 설렙니다. 이해되지 않았더라도 포기하지 마세요. 예제를 하나 골라 망가뜨려 보고, 출력문을 추가하고, test를 작성해 보세요. code를 직접 만지고 여러분의 code도 만들어 본 다음, 이해되지 않던 부분으로 돌아와 다시 읽어 보세요.
