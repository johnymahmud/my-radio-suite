import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export function isR2Configured(): boolean {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKey = process.env.R2_ACCESS_KEY_ID;
  const secretKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET_NAME;
  const publicBase = process.env.R2_PUBLIC_BASE_URL;

  return Boolean(
    accountId &&
      accessKey &&
      secretKey &&
      bucket &&
      publicBase &&
      !accountId.includes('your_cloudflare_account_id') &&
      !accessKey.includes('your_r2_access_key')
  );
}

function getR2Client(): S3Client {
  const accountId = process.env.R2_ACCOUNT_ID!;
  return new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  });
}

export async function createR2PresignedUploadUrl(params: {
  filename: string;
  contentType: string;
}): Promise<{ uploadUrl: string; r2Key: string; publicUrl: string }> {
  const bucket = process.env.R2_BUCKET_NAME!;
  const publicBase = process.env.R2_PUBLIC_BASE_URL!.replace(/\/+$/, '');

  const sanitized = params.filename
    .toLowerCase()
    .replace(/[^a-z0-9.\-_]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);

  const r2Key = `autodj/${Date.now()}-${sanitized || 'track.mp3'}`;
  const client = getR2Client();

  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: r2Key,
    ContentType: params.contentType || 'audio/mpeg',
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn: 600 });
  const publicUrl = `${publicBase}/${r2Key}`;

  return { uploadUrl, r2Key, publicUrl };
}

export async function deleteR2Object(r2Key: string): Promise<void> {
  const bucket = process.env.R2_BUCKET_NAME!;
  const client = getR2Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: r2Key,
    })
  );
}
