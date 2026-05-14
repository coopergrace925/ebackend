export class ApiFeatures {
  constructor(model, queryString) {
    this.model = model; // Prisma model
    this.mongooseQuery = model; // Keep for backward compatibility
    this.queryString = queryString;
    this.prismaOptions = {
      where: {},
      skip: 0,
      take: 3,
      orderBy: {},
      select: undefined
    };
  }

  //1-Pagination
  pagination() {
    const PAGE_LIMIT = 3;
    let PAGE_NUMBER = this.queryString.page * 1 || 1;
    if (this.queryString.page <= 0) PAGE_NUMBER = 1;
    const PAGE_SKIP = (PAGE_NUMBER - 1) * PAGE_LIMIT;

    this.prismaOptions.skip = PAGE_SKIP;
    this.prismaOptions.take = PAGE_LIMIT;

    // Mongoose compatibility
    if (this.mongooseQuery?.skip) {
      this.mongooseQuery.skip(PAGE_SKIP).limit(PAGE_LIMIT);
    }
    return this;
  }

  //2-Filteration
  filteration() {
    let filterObj = { ...this.queryString };
    let excludedQuery = ["page", "sort", "fields", "keyword"];

    excludedQuery.forEach((ele) => {
      delete filterObj[ele];
    });

    // Convert MongoDB operators to Prisma
    Object.keys(filterObj).forEach(key => {
      const value = filterObj[key];
      if (typeof value === 'object') {
        const prismaFilter = {};
        Object.keys(value).forEach(op => {
          const opMap = { gt: 'gt', gte: 'gte', lt: 'lt', lte: 'lte' };
          if (opMap[op]) {
            prismaFilter[opMap[op]] = value[op];
          }
        });
        this.prismaOptions.where[key] = prismaFilter;
      } else {
        this.prismaOptions.where[key] = value;
      }
    });

    // Mongoose compatibility
    if (this.mongooseQuery?.find) {
      filterObj = JSON.stringify(filterObj);
      filterObj = filterObj.replace(/\b(gt|gte|lt|lte)\b/g, (match) => `$${match}`);
      filterObj = JSON.parse(filterObj);
      this.mongooseQuery.find(filterObj);
    }
    return this;
  }

  //3-Sort
  sort() {
    if (this.queryString.sort) {
      const sortFields = this.queryString.sort.split(",");
      sortFields.forEach(field => {
        const order = field.startsWith('-') ? 'desc' : 'asc';
        const fieldName = field.replace('-', '');
        this.prismaOptions.orderBy[fieldName] = order;
      });

      // Mongoose compatibility
      if (this.mongooseQuery?.sort) {
        let sortedBy = this.queryString.sort.split(",").join(" ");
        this.mongooseQuery.sort(sortedBy);
      }
    }
    return this;
  }

  //4-Search
  search() {
    if (this.queryString.keyword) {
      this.prismaOptions.where.OR = [
        { title: { contains: this.queryString.keyword, mode: 'insensitive' } },
        { description: { contains: this.queryString.keyword, mode: 'insensitive' } },
        { name: { contains: this.queryString.keyword, mode: 'insensitive' } }
      ];

      // Mongoose compatibility
      if (this.mongooseQuery?.find) {
        this.mongooseQuery.find({
          $or: [
            { title: { $regex: this.queryString.keyword, $options: "i" } },
            { descripton: { $regex: this.queryString.keyword, $options: "i" } },
          ],
        });
      }
    }
    return this;
  }

  //5-Fields
  fields() {
    if (this.queryString.fields) {
      const fields = this.queryString.fields.split(",");
      this.prismaOptions.select = {};
      fields.forEach(field => {
        this.prismaOptions.select[field] = true;
      });
    }
    return this;
  }

  // Execute Prisma query
  async prismaQuery(additionalOptions = {}) {
    const options = {
      ...this.prismaOptions,
      where: { ...this.prismaOptions.where, ...additionalOptions.where }
    };
    return await this.model.findMany(options);
  }
}
