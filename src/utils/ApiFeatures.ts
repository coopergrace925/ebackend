interface QueryString {
  [key: string]: any;
  page?: string;
  sort?: string;
  fields?: string;
  keyword?: string;
  limit?: string;
}

interface PrismaOptions {
  where: Record<string, any>;
  skip: number;
  take: number;
  orderBy: Record<string, 'asc' | 'desc'>;
  select: Record<string, boolean> | undefined;
}

export class ApiFeatures {
  model: any;
  queryString: QueryString;
  prismaOptions: PrismaOptions;

  constructor(model: any, queryString: QueryString) {
    this.model = model;
    this.queryString = queryString;
    this.prismaOptions = {
      where: {},
      skip: 0,
      take: 3,
      orderBy: {},
      select: undefined,
    };
  }

  pagination(): this {
    const PAGE_LIMIT = 3;
    let PAGE_NUMBER = Number(this.queryString.page) || 1;
    if (PAGE_NUMBER <= 0) PAGE_NUMBER = 1;
    const PAGE_SKIP = (PAGE_NUMBER - 1) * PAGE_LIMIT;

    this.prismaOptions.skip = PAGE_SKIP;
    this.prismaOptions.take = PAGE_LIMIT;
    return this;
  }

  filteration(): this {
    const filterObj: Record<string, any> = { ...this.queryString };
    const excludedQuery = ['page', 'sort', 'fields', 'keyword'];
    excludedQuery.forEach((ele) => delete filterObj[ele]);

    Object.keys(filterObj).forEach((key) => {
      const value = filterObj[key];
      if (typeof value === 'object' && value !== null) {
        const prismaFilter: Record<string, any> = {};
        const opMap: Record<string, string> = { gt: 'gt', gte: 'gte', lt: 'lt', lte: 'lte' };
        Object.keys(value).forEach((op) => {
          if (opMap[op]) {
            prismaFilter[opMap[op]] = value[op];
          }
        });
        this.prismaOptions.where[key] = prismaFilter;
      } else {
        this.prismaOptions.where[key] = value;
      }
    });
    return this;
  }

  sort(): this {
    if (this.queryString.sort) {
      const sortFields = this.queryString.sort.split(',');
      sortFields.forEach((field: string) => {
        const order: 'asc' | 'desc' = field.startsWith('-') ? 'desc' : 'asc';
        const fieldName = field.replace('-', '');
        this.prismaOptions.orderBy[fieldName] = order;
      });
    }
    return this;
  }

  search(): this {
    if (this.queryString.keyword) {
      this.prismaOptions.where.OR = [
        { title: { contains: this.queryString.keyword, mode: 'insensitive' } },
        { description: { contains: this.queryString.keyword, mode: 'insensitive' } },
        { name: { contains: this.queryString.keyword, mode: 'insensitive' } },
      ];
    }
    return this;
  }

  fields(): this {
    if (this.queryString.fields) {
      const fields = this.queryString.fields.split(',');
      this.prismaOptions.select = {};
      fields.forEach((field: string) => {
        this.prismaOptions.select![field] = true;
      });
    }
    return this;
  }

  async prismaQuery(additionalOptions: { where?: Record<string, any> } = {}): Promise<any[]> {
    const options = {
      ...this.prismaOptions,
      where: { ...this.prismaOptions.where, ...additionalOptions.where },
    };
    return await this.model.findMany(options);
  }
}
