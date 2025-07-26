type Foo = 'a' | 'b';

type Bar = 'a';

/**
 * 分布式条件类型
 * ('a' extends 'a' ? never : 'a') | ('b' extends 'a' ? never : 'b')
 * */
type Ni = Exclude<Foo, Bar>;
/**
 * 分布式条件类型
 * ('a' extends 'a' ? 'a' : never) | ('b' extends 'a' ? 'b' : never)
 * */
type Ti = Extract<Foo, Bar>;
/**
 * 分布式条件类型
 * (null & {}) | (1 & {})
 * */
type Ci = NonNullable<null | 1>;
// in关键字是对联合类型做遍历
type Bi = keyof any;
