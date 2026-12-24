import {sqliteTable,text,integer,index} from 'drizzle-orm/sqlite-core';
export const works = sqliteTable('works',{
 id:text('id').primaryKey(),
 land:text('land').notNull(),
 creator:text('creator').notNull(),
 nickname:text('nickname').notNull(),
 title:text('title').notNull(),
 story:text('story').notNull(),
 media:text('media').notNull(),
 mime:text('mime').notNull(),
 size:integer('size').notNull(),
 preview:integer('preview').notNull(),
 created:integer('created').notNull(),
},t=>[index('works_land_created').on(t.land,t.created),index('works_creator').on(t.creator),index('works_latest').on(t.created)]);
